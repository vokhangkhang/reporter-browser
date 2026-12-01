param(
  [Parameter(Mandatory = $true)]
  [string]$Text,
  [ValidateRange(-10, 10)]
  [int]$Rate = 0
)

$ErrorActionPreference = 'Stop'
try {
  Add-Type -AssemblyName System.Speech
  $synth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
  if ($null -eq $synth) { throw 'Windows Speech Synthesizer is unavailable.' }
  $synth.Rate = $Rate
  $synth.Volume = 100
  $synth.Speak($Text)
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
} finally {
  if ($null -ne $synth) { $synth.Dispose() }
}
