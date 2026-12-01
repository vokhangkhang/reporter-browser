import argparse
import os
import tempfile

import simpleaudio as sa
from gtts import gTTS
from pydub import AudioSegment
from pydub.effects import speedup


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--text', required=True)
    parser.add_argument('--lang', default='vi')
    parser.add_argument('--speed', type=float, default=1.0)
    args = parser.parse_args()

    fd, audio_path = tempfile.mkstemp(prefix='reporter-gtts-', suffix='.mp3')
    os.close(fd)
    try:
        gTTS(text=args.text, lang=args.lang, slow=False).save(audio_path)
        sound = AudioSegment.from_mp3(audio_path)
        if args.speed != 1.0:
            sound = speedup(sound, playback_speed=args.speed, chunk_size=50, crossfade=25)
        play_obj = sa.play_buffer(sound.raw_data, sound.channels, sound.sample_width, sound.frame_rate)
        play_obj.wait_done()
    finally:
        try:
            os.remove(audio_path)
        except FileNotFoundError:
            pass


if __name__ == '__main__':
    main()
