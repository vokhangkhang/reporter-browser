import {chromium} from 'playwright';
import {readFile, mkdir, unlink, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname, resolve} from 'node:path';
import readline from 'node:readline/promises';
import process from 'node:process';
import {stdin as input, stdout as output} from 'node:process';
import {loadConfig, localPath} from './lib/config.mjs';

const config = await loadConfig();
const args = parseArgs(process.argv.slice(2));
if (!args.plan) {
  console.error('Usage: npm.cmd run present:play -- --plan .local/plans/presentations/demo-presentation.json [--windows-recording] [--no-confirm]');
  process.exit(2);
}

const planPath = resolve(args.plan);
const plan = JSON.parse(await readFile(planPath, 'utf8'));
const baseUrl = plan.baseUrl ?? '';
const speakScript = resolve(dirname(fileURLToPath(import.meta.url)), 'windows-speak.ps1');
const edgeSpeakScript = resolve(dirname(fileURLToPath(import.meta.url)), 'edge-speak.py');
const gttsSpeakScript = resolve(dirname(fileURLToPath(import.meta.url)), 'gtts-speak.py');
const pythonPath = config.tts?.pythonPath ?? process.env.REPORTER_PYTHON ?? 'python';
const defaultSpeechRate = config.tts?.defaultRate ?? 0;
const recorderScript = resolve(dirname(fileURLToPath(import.meta.url)), 'windows-recorder.ps1');
const rl = readline.createInterface({input, output});
const metrics = {startedAt: new Date().toISOString(), utterances: [], steps: [], recording: Boolean(args.windowsRecording)};
const runId = `${metrics.startedAt.replace(/[:.]/g, '-')}-${randomUUID()}`;
const runDir = localPath(`.local/evidence/presentations/${runId}`);
const metricsPath = args.metrics ? resolve(args.metrics) : resolve(runDir, 'metrics.json');
let browser;
let context;
let page;
let recordingStarted = false;

function parseArgs(values) {
  const parsed = {confirm: true, windowsRecording: false};
  for (let i = 0; i < values.length; i += 1) {
    const value = values[i];
    if (value === '--plan') parsed.plan = values[++i];
    else if (value === '--no-confirm') parsed.confirm = false;
    else if (value === '--windows-recording') parsed.windowsRecording = true;
    else if (value === '--playwright-video') parsed.playwrightVideo = true;
    else if (value === '--allow-silent') parsed.allowSilent = true;
    else if (value === '--fallback-speech') parsed.fallbackSpeech = true;
    else if (value === '--video-dir') parsed.videoDir = values[++i];
    else if (value === '--speech-rate') parsed.speechRate = Number(values[++i]);
    else if (value === '--voice') parsed.voice = values[++i];
    else if (value === '--tts-engine') parsed.ttsEngine = values[++i];
    else if (value === '--metrics') parsed.metrics = values[++i];
    else throw new Error(`Unknown option: ${value}`);
  }
  return parsed;
}

function runPowerShell(script, scriptArgs) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, ...scriptArgs], {stdio: 'inherit'});
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolvePromise() : reject(new Error(`PowerShell exited with code ${code}`)));
  });
}

function runEdgeSpeech(text, rate, voice) {
  const edgeRate = `${rate >= 0 ? '+' : ''}${Math.round(Number(rate ?? 0) * 10)}%`;
  return new Promise((resolvePromise, reject) => {
    const child = spawn(pythonPath, [edgeSpeakScript, '--text', text, '--voice', voice, '--rate', edgeRate], {stdio: 'inherit'});
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolvePromise() : reject(new Error(`edge-tts exited with code ${code}`)));
  });
}

function runGttsSpeech(text, rate) {
  const speed = Math.max(0.5, 1 + Number(rate ?? 0) / 10);
  return new Promise((resolvePromise, reject) => {
    const child = spawn(pythonPath, [gttsSpeakScript, '--text', text, '--lang', 'vi', '--speed', String(speed)], {stdio: 'inherit'});
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolvePromise() : reject(new Error(`gTTS exited with code ${code}`)));
  });
}

async function present(text, rate) {
  if (!text) return;
  const started = Date.now();
  process.stdout.write(`\nBot: ${text}\n`);
  const ttsEngine = args.ttsEngine ?? plan.ttsEngine ?? config.tts?.engine ?? 'gtts';
  let speechEngine = ttsEngine;
  try {
    if (ttsEngine === 'gtts') await runGttsSpeech(text, rate);
    else if (ttsEngine === 'edge-tts') await runEdgeSpeech(text, rate, args.voice ?? plan.voice ?? config.tts?.voice ?? 'vi-VN-HoaiMyNeural');
    else throw new Error(`Unsupported TTS engine: ${ttsEngine}`);
  } catch (error) {
    if (args.allowSilent) {
      speechEngine = 'silent-unavailable';
      console.warn(`Speech unavailable; continuing silently: ${error.message}`);
      const finished = Date.now();
      metrics.utterances.push({text, rate: rate ?? 0, speechEngine, startedAt: new Date(started).toISOString(), finishedAt: new Date(finished).toISOString(), durationMs: finished - started, confirmed: false});
      return;
    }
    if (!args.fallbackSpeech) throw error;
    if (!page) throw error;
    speechEngine = 'chrome-speechSynthesis';
    const browserRate = Math.max(0.5, Math.min(2, 1 + Number(rate ?? 0) / 10));
    await page.evaluate(async ({text: value, rate: speechRate}) => {
      await new Promise((resolvePromise, reject) => {
        const utterance = new SpeechSynthesisUtterance(value);
        utterance.lang = 'vi-VN';
        utterance.rate = speechRate;
        utterance.onend = resolvePromise;
        utterance.onerror = event => reject(new Error(`Chrome speechSynthesis error: ${event.error}`));
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
      });
    }, {text, rate: browserRate});
  }
  const finished = Date.now();
  const entry = {text, rate: rate ?? 0, speechEngine, startedAt: new Date(started).toISOString(), finishedAt: new Date(finished).toISOString(), durationMs: finished - started, confirmed: !args.confirm};
  if (args.confirm) {
    const answer = await rl.question('Đã phát xong câu này chưa? Nhập Enter để tiếp tục, hoặc gõ stop để dừng: ');
    if (answer.trim().toLowerCase() === 'stop') throw new Error('Presentation stopped by user.');
    entry.confirmed = true;
  }
  metrics.utterances.push(entry);
}

function absoluteUrl(value) {
  return new URL(value, baseUrl || undefined).toString();
}

async function executeStep(step, index) {
  const started = Date.now();
  let extraMetrics = {};
  switch (step.action) {
    case 'goto':
      await page.goto(absoluteUrl(step.url), {waitUntil: step.waitUntil ?? 'domcontentloaded', timeout: step.timeout ?? 45000});
      break;
    case 'click':
      await page.locator(step.selector).click({timeout: step.timeout ?? 15000});
      break;
    case 'fill':
      await page.locator(step.selector).fill(String(step.value ?? ''), {timeout: step.timeout ?? 15000});
      break;
    case 'press':
      await page.locator(step.selector).press(step.key, {timeout: step.timeout ?? 15000});
      break;
    case 'upload':
      await page.locator(step.selector).setInputFiles(resolve(step.path), {timeout: step.timeout ?? 15000});
      break;
    case 'playAudio': {
      const result = await page.locator(step.selector).evaluate(async (element, options) => {
        const startedAt = performance.now();
        const plays = [];
        const onPlay = () => plays.push(performance.now());
        element.addEventListener('play', onPlay);
        element.playbackRate = options.rate ?? 1;
        element.currentTime = options.startAt ?? 0;
        const ended = new Promise((resolvePromise, reject) => {
          const timer = setTimeout(() => reject(new Error('Audio playback timeout.')), options.timeout ?? 120000);
          element.addEventListener('ended', () => {
            clearTimeout(timer);
            resolvePromise();
          }, {once: true});
        });
        await element.play();
        await ended;
        element.removeEventListener('play', onPlay);
        return {playCount: plays.length, playbackRate: element.playbackRate, durationMs: Math.round(performance.now() - startedAt)};
      }, {rate: step.rate ?? 1, startAt: step.startAt ?? 0, timeout: step.timeout ?? 120000});
      extraMetrics = {audio: result};
      if (step.deleteAfterPlay && step.path) {
        const audioPath = resolve(step.path);
        await unlink(audioPath);
        extraMetrics.audio.deletedFile = audioPath;
      }
      break;
    }
    case 'measurePage': {
      const result = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const resources = performance.getEntriesByType('resource');
        return {
          url: location.href,
          ttfbMs: nav ? Math.round(nav.responseStart - nav.requestStart) : null,
          domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd - nav.startTime) : null,
          loadEventMs: nav ? Math.round(nav.loadEventEnd - nav.startTime) : null,
          transferSize: resources.reduce((sum, item) => sum + (item.transferSize || 0), 0),
          resourceCount: resources.length,
          jsResourceCount: resources.filter(item => item.initiatorType === 'script').length,
          imageResourceCount: resources.filter(item => item.initiatorType === 'img').length,
        };
      });
      extraMetrics = {performance: result};
      break;
    }
    case 'inspectSeo': {
      const result = await page.evaluate(() => ({
        url: location.href,
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.content ?? null,
        robots: document.querySelector('meta[name="robots"]')?.content ?? null,
        canonical: document.querySelector('link[rel="canonical"]')?.href ?? null,
        hreflang: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(item => ({lang: item.hreflang, href: item.href})),
        h1: [...document.querySelectorAll('h1')].map(item => item.innerText.trim()),
        jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map(item => item.textContent?.trim()).filter(Boolean),
        wordCount: (document.body.innerText || '').trim().split(/\s+/).filter(Boolean).length,
        images: [...document.images].map(image => ({src: image.currentSrc || image.src, alt: image.alt, loading: image.loading})),
        missingAltCount: [...document.images].filter(image => !image.alt?.trim()).length,
      }));
      extraMetrics = {seo: result};
      break;
    }
    case 'sitemapCompare': {
      const results = [];
      const routeSet = new Set();
      const routesByOrigin = new Map();
      for (const origin of step.origins ?? []) {
        const sitemapUrl = new URL(step.sitemapPath ?? '/sitemap.xml', origin.baseUrl).toString();
        try {
          await page.goto(sitemapUrl, {waitUntil: 'domcontentloaded', timeout: step.timeout ?? 45000});
          const urls = await page.evaluate(() => {
            const nodes = [...document.querySelectorAll('loc')].map(node => node.textContent.trim()).filter(Boolean);
            if (nodes.length) return nodes;
            return [...(document.documentElement.textContent.matchAll(/https?:\/\/[^\s<]+/g) ?? [])].map(match => match[0]);
          });
          const originRoutes = new Set();
          for (const url of urls) {
            const parsed = new URL(url);
            if (!parsed.pathname.endsWith('.xml')) {
              const route = parsed.pathname + parsed.search;
              originRoutes.add(route);
              routeSet.add(route);
            }
          }
          routesByOrigin.set(origin.name, originRoutes);
        } catch (error) {
          routesByOrigin.set(origin.name, new Set());
          results.push({origin: origin.name, route: step.sitemapPath ?? '/sitemap.xml', kind: 'sitemap', error: error.message});
        }
      }
      const routes = [...routeSet].slice(0, step.maxPages ?? 100);
      for (const origin of step.origins ?? []) {
        for (const route of routes) {
          if (!routesByOrigin.get(origin.name)?.has(route)) {
            results.push({origin: origin.name, route, kind: 'missing-in-sitemap', status: null});
            continue;
          }
          const url = new URL(route, origin.baseUrl).toString();
          const startedAt = Date.now();
          try {
            const response = await page.goto(url, {waitUntil: 'domcontentloaded', timeout: step.timeout ?? 45000});
            await page.waitForTimeout(step.settleMs ?? 500);
            const pageData = await page.evaluate(() => {
              const nav = performance.getEntriesByType('navigation')[0];
              const resources = performance.getEntriesByType('resource');
              return {
                title: document.title,
                description: document.querySelector('meta[name="description"]')?.content ?? null,
                robots: document.querySelector('meta[name="robots"]')?.content ?? null,
                canonical: document.querySelector('link[rel="canonical"]')?.href ?? null,
                hreflang: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(item => ({lang: item.hreflang, href: item.href})),
                h1: [...document.querySelectorAll('h1')].map(item => item.innerText.trim()),
                jsonLdCount: document.querySelectorAll('script[type="application/ld+json"]').length,
                missingAltCount: [...document.images].filter(image => !image.alt?.trim()).length,
                wordCount: (document.body.innerText || '').trim().split(/\s+/).filter(Boolean).length,
                ttfbMs: nav ? Math.round(nav.responseStart - nav.requestStart) : null,
                domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd - nav.startTime) : null,
                loadEventMs: nav ? Math.round(nav.loadEventEnd - nav.startTime) : null,
                transferSize: resources.reduce((sum, item) => sum + (item.transferSize || 0), 0),
                resourceCount: resources.length,
              };
            });
            const screenshotPath = resolve(step.screenshotDir ?? resolve(runDir, `sitemap-${index + 1}`), `${origin.name}-${String(results.length + 1).padStart(3, '0')}.png`);
            await mkdir(dirname(screenshotPath), {recursive: true});
            await page.screenshot({path: screenshotPath, fullPage: false});
            results.push({origin: origin.name, route, status: response?.status() ?? null, durationMs: Date.now() - startedAt, screenshotPath, ...pageData});
          } catch (error) {
            results.push({origin: origin.name, route, durationMs: Date.now() - startedAt, error: error.message});
          }
        }
      }
      extraMetrics = {sitemapRoutes: routes, sitemapComparison: results};
      break;
    }
    case 'guidedCompare': {
      const results = [];
      const rate = step.speechRate ?? args.speechRate ?? plan.speechRate ?? defaultSpeechRate;
      const routeSlug = route => route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 80) || 'home';
      const collect = async (origin, route) => {
        const url = new URL(route, origin.baseUrl).toString();
        const startedAt = Date.now();
        const response = await page.goto(url, {waitUntil: 'domcontentloaded', timeout: step.timeout ?? 45000});
        const rawHtml = await response?.text() ?? '';
        const serverHtml = await page.evaluate(html => {
          const doc = new DOMParser().parseFromString(html, 'text/html');
          const main = doc.querySelector('main') ?? doc.body;
          const text = (main?.textContent ?? '').replace(/\s+/g, ' ').trim();
          const headings = [...doc.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(node => ({level: Number(node.tagName.slice(1)), text: (node.textContent ?? '').replace(/\s+/g, ' ').trim()}));
          const jsonLd = [...doc.querySelectorAll('script[type="application/ld+json"]')].map(node => node.textContent?.trim()).filter(Boolean);
          return {title: doc.title, description: doc.querySelector('meta[name="description"]')?.content ?? null, canonical: doc.querySelector('link[rel="canonical"]')?.href ?? null, headings, wordCount: text.split(/\\s+/).filter(Boolean).length, mainText: text, mainHtmlBytes: new TextEncoder().encode(main?.innerHTML ?? '').length, htmlBytes: new TextEncoder().encode(html).length, jsonLd, imageCount: main?.querySelectorAll('img').length ?? 0, linkCount: main?.querySelectorAll('a[href]').length ?? 0};
        }, rawHtml);
        const stability = await page.evaluate(async ({intervalMs, requiredStable, timeoutMs}) => {
          const signature = () => {
            const root = document.querySelector('main') ?? document.querySelector('[role="main"]') ?? document.body;
            return `${root?.textContent?.replace(/\s+/g, ' ').trim().length ?? 0}:${root?.querySelectorAll('h1,h2,h3,h4,h5,h6').length ?? 0}:${root?.querySelectorAll('a[href]').length ?? 0}`;
          };
          const started = performance.now();
          let previous = '';
          let stable = 0;
          while (performance.now() - started < timeoutMs && stable < requiredStable) {
            await new Promise(resolve => setTimeout(resolve, intervalMs));
            const current = signature();
            stable = current === previous ? stable + 1 : 0;
            previous = current;
          }
          return {stable: stable >= requiredStable, waitedMs: Math.round(performance.now() - started), signature: previous};
        }, {intervalMs: step.stabilityIntervalMs ?? 500, requiredStable: step.stabilityChecks ?? 4, timeoutMs: step.stabilityTimeoutMs ?? 15000});
        const capture = () => page.evaluate(() => {
          const visibleText = node => (node?.textContent || '').replace(/\s+/g, ' ').trim();
          const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(node => ({level: Number(node.tagName.slice(1)), text: visibleText(node)}));
          const main = document.querySelector('main') ?? document.body;
          const links = [...main.querySelectorAll('a[href]')].map(node => ({text: visibleText(node), href: node.href}));
          const images = [...main.querySelectorAll('img')].map(node => ({alt: node.getAttribute('alt'), src: node.getAttribute('src'), loading: node.loading}));
          const text = visibleText(main);
          const jsonLd = [...document.querySelectorAll('script[type="application/ld+json"]')].map(node => node.textContent?.trim()).filter(Boolean);
          const nav = performance.getEntriesByType('navigation')[0];
          const resourceEntries = performance.getEntriesByType('resource');
          return {
            title: document.title,
            description: document.querySelector('meta[name="description"]')?.content ?? null,
            robots: document.querySelector('meta[name="robots"]')?.content ?? null,
            canonical: document.querySelector('link[rel="canonical"]')?.href ?? null,
            hreflang: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(node => ({lang: node.hreflang, href: node.href})),
            lang: document.documentElement.lang || null,
            h1: [...document.querySelectorAll('h1')].map(visibleText),
            headings,
            mainText: text,
            wordCount: text.split(/\s+/).filter(Boolean).length,
            paragraphCount: main.querySelectorAll('p').length,
            listItemCount: main.querySelectorAll('li').length,
            tableCount: main.querySelectorAll('table').length,
            linkCount: links.length,
            links,
            images,
            missingAltCount: images.filter(image => !image.alt?.trim()).length,
            jsonLd,
            htmlBytes: new TextEncoder().encode(document.documentElement.outerHTML).length,
            mainHtmlBytes: new TextEncoder().encode(main.innerHTML).length,
            ttfbMs: nav ? Math.round(nav.responseStart - nav.requestStart) : null,
            resourceCount: resourceEntries.length
          };
        });
        const initialHtml = await capture();
        let scrollMetrics = {};
        if (step.scrollToEnd ?? false) {
          scrollMetrics = await page.evaluate(async ({stepPx, pauseMs, maxSteps}) => {
            const initialHeight = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
            const total = Math.ceil(initialHeight / stepPx);
            for (let i = 1; i <= Math.min(total, maxSteps); i += 1) {
              window.scrollTo(0, Math.min(i * stepPx, initialHeight));
              await new Promise(resolve => setTimeout(resolve, pauseMs));
            }
            await new Promise(resolve => setTimeout(resolve, pauseMs));
            return {scrollSteps: Math.min(total, maxSteps), scrollStepPx: stepPx, scrollPauseMs: pauseMs};
          }, {stepPx: step.scrollStepPx ?? 250, pauseMs: step.scrollPauseMs ?? 700, maxSteps: step.maxScrollSteps ?? 40});
        }
        const renderedHtml = await capture();
        const data = await page.evaluate(() => {
          const nav = performance.getEntriesByType('navigation')[0];
          const resources = performance.getEntriesByType('resource');
          return {
            domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd - nav.startTime) : null,
            loadEventMs: nav ? Math.round(nav.loadEventEnd - nav.startTime) : null,
            resourceCount: resources.length,
          };
        });
        const screenshotPath = resolve(step.screenshotDir ?? resolve(runDir, `guided-${index + 1}`), `${origin.name}-${routeSlug(route)}.png`);
        await mkdir(dirname(screenshotPath), {recursive: true});
        await page.screenshot({path: screenshotPath, fullPage: false});
        return {origin: origin.name, route, status: response?.status() ?? null, screenshotPath, serverHtml, stability, scrollMetrics, initialHtml, renderedHtml, ...data};
      };
      for (const routeInfo of step.routes ?? []) {
        const route = typeof routeInfo === 'string' ? routeInfo : routeInfo.path;
        const label = typeof routeInfo === 'string' ? route : routeInfo.label;
        await present(`Bây giờ tôi mở trang ${label} trên staging để kiểm tra.`, rate);
        const staging = await collect(step.origins[0], route);
        await present(`Staging trả về ${staging.status}; server HTML có ${staging.serverHtml.wordCount} từ và ${staging.serverHtml.headings.length} heading, DOM ổn định ${staging.stability.stable ? 'có' : 'chưa'} sau ${staging.stability.waitedMs} mili giây.`, rate);
        await present(`Tiếp theo tôi mở đúng trang ${label} trên production để so sánh.`, rate);
        const production = await collect(step.origins[1], route);
        await present(`Production trả về ${production.status}; server HTML có ${production.serverHtml.wordCount} từ và ${production.serverHtml.headings.length} heading, DOM ổn định ${production.stability.stable ? 'có' : 'chưa'} sau ${production.stability.waitedMs} mili giây.`, rate);
        await present(`So sánh ${label}: server HTML staging ${staging.serverHtml.wordCount} từ/${staging.serverHtml.headings.length} heading, production ${production.serverHtml.wordCount}/${production.serverHtml.headings.length}; DOM sau render lần lượt ${staging.renderedHtml.wordCount} và ${production.renderedHtml.wordCount} từ.`, rate);
        results.push({route, staging, production});
      }
      extraMetrics = {guidedComparison: results};
      break;
    }
    case 'expectText':
      await page.getByText(step.text, {exact: step.exact ?? false}).first().waitFor({state: 'visible', timeout: step.timeout ?? 15000});
      break;
    case 'expectUrl':
      await page.waitForURL(step.url, {timeout: step.timeout ?? 15000});
      break;
    case 'wait':
      await page.waitForTimeout(step.ms ?? 1000);
      break;
    case 'screenshot': {
      const screenshotPath = resolve(step.path ?? resolve(runDir, `step-${index + 1}.png`));
      await mkdir(dirname(screenshotPath), {recursive: true});
      await page.screenshot({path: screenshotPath, fullPage: step.fullPage ?? true});
      extraMetrics = {screenshotPath};
      break;
    }
    default:
      throw new Error(`Unsupported action at step ${index + 1}: ${step.action}`);
  }
  metrics.steps.push({index: index + 1, action: step.action, durationMs: Date.now() - started, url: page.url(), ...extraMetrics});
  await present(step.say, step.speechRate ?? args.speechRate ?? plan.speechRate ?? defaultSpeechRate);
}

try {
  if (args.playwrightVideo) {
    browser = await chromium.launch({headless: false, executablePath: config.chrome.executablePath});
    context = await browser.newContext({recordVideo: {dir: resolve(args.videoDir ?? resolve(runDir, 'video'))}});
  } else {
    browser = await chromium.connectOverCDP(config.chrome.cdpUrl, {timeout: 20000});
    context = browser.contexts()[0];
    if (!context) throw new Error('Chrome has no browser context.');
  }
  page = await context.newPage();
  if (args.windowsRecording) {
    await runPowerShell(recorderScript, ['-Action', 'start']);
    recordingStarted = true;
  }
  await present(plan.intro, plan.speechRate ?? args.speechRate ?? defaultSpeechRate);
  for (const [index, step] of (plan.steps ?? []).entries()) await executeStep(step, index);
  await present(plan.outro, plan.speechRate ?? args.speechRate ?? defaultSpeechRate);
} catch (error) {
  metrics.error = error.message;
  console.error(`Presentation failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  metrics.finishedAt = new Date().toISOString();
  if (recordingStarted) await runPowerShell(recorderScript, ['-Action', 'stop']).catch(error => console.warn(`Could not stop Windows recording: ${error.message}`));
  const video = args.playwrightVideo ? page?.video() : undefined;
  await page?.close().catch(() => {});
  if (args.playwrightVideo) await context?.close().catch(() => {});
  await browser?.close().catch(() => {});
  rl.close();
  try {
    if (video) metrics.videoPath = await video.path();
    await mkdir(dirname(metricsPath), {recursive: true});
    await writeFile(metricsPath, JSON.stringify(metrics, null, 2));
    console.log(JSON.stringify({ok: !metrics.error, steps: metrics.steps.length, utterances: metrics.utterances.length, metrics: metricsPath}, null, 2));
  } catch (error) {
    console.error(`Could not save presentation metrics: ${error.message}`);
    process.exitCode = 1;
  }
}
