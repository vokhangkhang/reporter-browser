import argparse
import asyncio
import os
import subprocess
import tempfile
from pathlib import Path

import edge_tts


def parse_args():
    parser = argparse.ArgumentParser()
    parser.add_argument('--text', required=True)
    parser.add_argument('--voice', default='vi-VN-HoaiMyNeural')
    parser.add_argument('--rate', default='+0%')
    return parser.parse_args()


async def synthesize(text, voice, rate, output):
    await edge_tts.Communicate(text, voice=voice, rate=rate).save(output)


def main():
    args = parse_args()
    fd, temp_name = tempfile.mkstemp(prefix='reporter-tts-', suffix='.mp3')
    os.close(fd)
    audio_path = Path(temp_name)
    try:
        asyncio.run(synthesize(args.text, args.voice, args.rate, str(audio_path)))
        subprocess.run(['ffplay.exe', '-hide_banner', '-loglevel', 'error', '-nodisp', '-autoexit', str(audio_path)], check=True)
    finally:
        audio_path.unlink(missing_ok=True)


if __name__ == '__main__':
    main()
