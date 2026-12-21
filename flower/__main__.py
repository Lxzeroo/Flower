"""Command-line entry point for stills and looping animation exports."""

import argparse
from collections import deque
from concurrent.futures import ProcessPoolExecutor
from math import isfinite
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from . import settings as s
from .render import Renderer, render_bytes


def parse_args():
    parser = argparse.ArgumentParser(description="Grow a seeded, procedural daisy bouquet.")
    parser.add_argument("--seed", type=int, default=s.DEFAULT_SEED, help="nonnegative layout seed")
    parser.add_argument("--export-gif", type=Path, metavar="PATH", help="export a repeating GIF")
    parser.add_argument("--export-mp4", type=Path, metavar="PATH", help="export an H.264 video")
    parser.add_argument("--export-png", type=Path, metavar="PATH", help="export a single PNG")
    parser.add_argument("--no-code-overlay", action="store_true", help="hide the scrolling source")
    parser.add_argument("--duration", type=float, default=s.DEFAULT_DURATION, help="loop length in seconds")
    parser.add_argument("--fps", type=int, default=s.DEFAULT_FPS, help="frame rate for animation exports")
    parser.add_argument("--width", type=int, default=s.WIDTH, help="export width, a positive multiple of 18")
    parser.add_argument("--time", type=float, metavar="SEC", help="PNG sample time (default: 49%% of the loop)")
    args = parser.parse_args()
    if not (args.export_gif or args.export_mp4 or args.export_png):
        args.export_mp4 = Path("renders/flower.mp4")
    if args.seed < 0:
        parser.error("--seed must be nonnegative")
    if args.fps <= 0 or not isfinite(args.duration) or args.duration <= 0:
        parser.error("--fps and --duration must be positive and finite")
    if args.width < 18 or args.width % 18:
        parser.error("--width must be a positive multiple of 18 for an exact 9:16 image")
    if args.time is not None and not isfinite(args.time):
        parser.error("--time must be finite")
    if args.export_gif and args.fps > 100:
        parser.error("GIF frame delays are stored in hundredths of a second, so use --fps <= 100")
    paths = [path for path in (args.export_png, args.export_mp4, args.export_gif) if path]
    if len({path.resolve() for path in paths}) != len(paths):
        parser.error("each export requires a distinct path")
    if (args.export_gif or args.export_mp4) and not shutil.which("ffmpeg"):
        parser.error("FFmpeg must be available on PATH for GIF and MP4 exports")
    return parser, args


def frames(settings, frame_count):
    _, duration, width, _ = settings
    times = (duration * i / frame_count for i in range(frame_count))
    if frame_count < 24:
        for seconds in times:
            yield render_bytes(settings, seconds)
        return

    # Keep output ordered and bound the number of full-resolution frames in RAM.
    workers = min(6, os.cpu_count() or 1)
    with ProcessPoolExecutor(max_workers=workers) as pool:
        pending = deque(pool.submit(render_bytes, settings, next(times)) for _ in range(workers * 2))
        for seconds in times:
            yield pending.popleft().result()
            pending.append(pool.submit(render_bytes, settings, seconds))
        while pending:
            yield pending.popleft().result()


def record(settings, fps, frame_count, temporary_path, codec_options):
    width = settings[2]
    height = width * s.HEIGHT // s.WIDTH
    command = [
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo",
        "-pix_fmt", "rgb24", "-video_size", f"{width}x{height}", "-framerate", str(fps),
        "-i", "pipe:0", "-an", "-threads", "4", *codec_options, str(temporary_path),
    ]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        try:
            for i, rgb in enumerate(frames(settings, frame_count)):
                encoder.stdin.write(rgb)
                if (i + 1) % max(fps * 2, 1) == 0 or i + 1 == frame_count:
                    print(f"Rendered {i + 1}/{frame_count} frames", flush=True)
        except BaseException:
            encoder.kill()
            raise
        finally:
            encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError("FFmpeg could not encode the animation")


def export_animation(settings, fps, count, mp4, gif):
    output_directory = (mp4 or gif).resolve().parent
    output_directory.mkdir(parents=True, exist_ok=True)
    mp4_options = ["-c:v", "libx264", "-preset", "fast", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
    # GIF needs a global palette. A lossless intermediate keeps the two passes bounded in RAM.
    with tempfile.TemporaryDirectory(prefix=".flower-", dir=output_directory) as scratch:
        work = Path(scratch)
        if gif:
            source = work / "frames.mkv"
            record(settings, fps, count, source, ["-c:v", "ffv1", "-pix_fmt", "bgr0"])
            palette = work / "palette.png"
            ffmpeg = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y"]
            subprocess.run([
                *ffmpeg, "-i", str(source), "-vf", "palettegen=stats_mode=full",
                "-frames:v", "1", "-update", "1", str(palette),
            ], check=True)
            with tempfile.TemporaryDirectory(prefix=".flower-", dir=gif.resolve().parent) as gif_scratch:
                temporary = Path(gif_scratch) / "flower.gif"
                subprocess.run([
                    *ffmpeg, "-i", str(source), "-i", str(palette), "-filter_complex",
                    "[0:v][1:v]paletteuse=dither=bayer:bayer_scale=3",
                    "-loop", "0", "-gifflags", "+transdiff", str(temporary),
                ], check=True)
                temporary.replace(gif)
            if mp4:
                subprocess.run([*ffmpeg, "-i", str(source), *mp4_options, str(work / "flower.mp4")], check=True)
        else:
            record(settings, fps, count, work / "flower.mp4", mp4_options)
        if mp4:
            (work / "flower.mp4").replace(mp4)


def main():
    parser, args = parse_args()
    count = max(1, round(args.duration * args.fps))
    # Round to a whole frame so the exact wrap time matches the encoded duration.
    duration = count / args.fps if (args.export_mp4 or args.export_gif) else args.duration
    settings = (args.seed, duration, args.width, not args.no_code_overlay)
    try:
        if args.export_png:
            args.export_png.parent.mkdir(parents=True, exist_ok=True)
            seconds = args.time if args.time is not None else duration * 0.49
            Renderer(*settings).frame(seconds).save(args.export_png, format="PNG")
            print(f"Saved {args.export_png}")
        if args.export_mp4 or args.export_gif:
            for path in (args.export_mp4, args.export_gif):
                if path:
                    path.parent.mkdir(parents=True, exist_ok=True)
            export_animation(settings, args.fps, count, args.export_mp4, args.export_gif)
            for path in (args.export_mp4, args.export_gif):
                if path:
                    print(f"Saved {path}")
    except (OSError, RuntimeError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Render failed: {error}\n")


if __name__ == "__main__":
    main()
