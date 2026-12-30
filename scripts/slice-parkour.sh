#!/usr/bin/env bash
# Slice a long Minecraft parkour / gameplay video into clean 9:16 65-second vertical MP4 clips.
# Automatically uses VAAPI GPU hardware decode/scale/encode when /dev/dri/renderD128 is available.
# Usage:
#   ./scripts/slice-parkour.sh /path/to/parkour.mp4 [output_dir] [segment_seconds=65]

set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <input_video.mp4> [output_dir] [segment_seconds=65]"
  exit 1
fi

INPUT="$1"
OUT_DIR="${2:-./parkour-clips}"
SEG_SEC="${3:-65}"

if [[ ! -f "$INPUT" ]]; then
  echo "Error: Input file not found: $INPUT"
  exit 1
fi

if ! command -v ffmpeg >/dev/null 2>&1 || ! command -v ffprobe >/dev/null 2>&1; then
  echo "Error: ffmpeg and ffprobe must be installed."
  exit 1
fi

mkdir -p "$OUT_DIR"

DIMS=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$INPUT")
WIDTH="${DIMS%x*}"
HEIGHT="${DIMS#*x}"

echo "Input: $INPUT (${WIDTH}x${HEIGHT})"
echo "Output: $OUT_DIR/parkour_%03d.mp4 (${SEG_SEC}s clips, muted for voiceovers)"

if [[ "$HEIGHT" -gt "$WIDTH" ]]; then
  echo "Detected vertical video — fast lossless segmentation (muted, faststart)..."
  ffmpeg -hide_banner -loglevel warning -stats \
    -i "$INPUT" \
    -an \
    -c:v copy \
    -f segment \
    -segment_time "$SEG_SEC" \
    -reset_timestamps 1 \
    -segment_format_options movflags=+faststart \
    "$OUT_DIR/parkour_%03d.mp4"
else
  CROP_W=$(( ((HEIGHT * 9 / 16) / 2) * 2 ))
  CROP_X=$(( (((WIDTH - CROP_W) / 2) / 2) * 2 ))

  if [[ -e /dev/dri/renderD128 ]] && ffmpeg -hide_banner -loglevel error -f lavfi -i testsrc=duration=0.1:size=320x240:rate=30 -vaapi_device /dev/dri/renderD128 -vf 'format=nv12,hwupload' -c:v h264_vaapi -f null - 2>/dev/null; then
    echo "Detected horizontal video + VAAPI GPU — hardware cropping (${CROP_W}x${HEIGHT} -> 720x1280 @ 60fps)..."
    ffmpeg -hide_banner -loglevel warning -stats \
      -hwaccel vaapi -hwaccel_device /dev/dri/renderD128 -hwaccel_output_format vaapi \
      -i "$INPUT" \
      -an \
      -vf "crop=${CROP_W}:${HEIGHT}:${CROP_X}:0,scale_vaapi=w=720:h=1280" \
      -c:v h264_vaapi -qp 24 \
      -g 120 \
      -f segment \
      -segment_time "$SEG_SEC" \
      -reset_timestamps 1 \
      -segment_format_options movflags=+faststart \
      "$OUT_DIR/parkour_%03d.mp4"
  else
    echo "Detected horizontal video — CPU center-cropping to 720x1280 @ 60fps H.264 (muted)..."
    ffmpeg -hide_banner -loglevel warning -stats \
      -i "$INPUT" \
      -an \
      -vf "crop=${CROP_W}:${HEIGHT}:${CROP_X}:0,scale=720:1280:flags=bilinear,fps=60" \
      -c:v libx264 -preset superfast -crf 22 -maxrate 2000k -bufsize 4000k -pix_fmt yuv420p \
      -g 120 -sc_threshold 0 \
      -f segment \
      -segment_time "$SEG_SEC" \
      -reset_timestamps 1 \
      -segment_format_options movflags=+faststart \
      "$OUT_DIR/parkour_%03d.mp4"
  fi
fi

COUNT=$(ls -1 "$OUT_DIR"/parkour_*.mp4 2>/dev/null | wc -l)
echo "Done! Created $COUNT vertical clips in $OUT_DIR"
