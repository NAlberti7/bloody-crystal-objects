BLOOD ?= blood
FFMPEG ?= ffmpeg
SRC := package.blood package.lock main.blood $(sort $(wildcard art/*.blood core/*.blood geo/*.blood render/*.blood))
ID := $(shell cat $(SRC) | cksum | cut -d ' ' -f 1)
WORK ?= temp/$(ID)
MEDIA := ../public/media
FLAGS := -loglevel error -y
H264 := -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -c:v libx264 -movflags +faststart -color_primaries bt709 -color_trc bt709 -colorspace bt709
VIDEO := -an $(H264)

.PHONY: all build test audio maps live portrait poster close terminal computer-photo movie
all: audio maps live portrait terminal

build:
	$(BLOOD) pkg fetch
	$(BLOOD) build -o ./pelagic --opt 3
	mkdir -p "$(WORK)" "$(MEDIA)"

test: build
	$(BLOOD) check
	$(BLOOD) test
	./pelagic 192 5 0 2 "$(WORK)/test" live
	./pelagic 192 5 144 145 "$(WORK)/test" live
	cmp "$(WORK)/test/f00000.png" "$(WORK)/test/f00144.png"
	! cmp -s "$(WORK)/test/f00000.png" "$(WORK)/test/f00001.png"

audio:
	cd ../sound && $(BLOOD) build lagoon --target wasm32-unknown-unknown --emit cdylib --release --opt 3 -o ../public/organ.wasm

maps: build
	./pelagic keys > "$(MEDIA)/keys.json"
	./pelagic switches > "$(MEDIA)/terminal.json"

terminal: build audio
	FFMPEG="$(FFMPEG)" node ../scripts/terminal-film.mjs "$(WORK)"
	node ../scripts/score.mjs "$(WORK)/terminal/water.f32" --water
	$(FFMPEG) $(FLAGS) -i "$(WORK)/terminal/computer.mp4" -f f32le -ar 48000 -ac 2 -i "$(WORK)/terminal/water.f32" -c:v copy -c:a aac -b:a 192k -af "afade=t=in:d=0.04,afade=t=out:st=5.96:d=0.04" -movflags +faststart ../press/computer.mp4

computer-photo: build
	mkdir -p ../press
	./pelagic 2048 32 0 1 "$(WORK)/computer-photo" computer
	cp "$(WORK)/computer-photo/f00000.png" ../press/computer.png

# The square performance plays the keys in time with the original recording.
movie: build
	mkdir -p renders
	./pelagic 1280 15 0 145 "$(WORK)/motion"
	cmp "$(WORK)/motion/f00000.png" "$(WORK)/motion/f00144.png"
	$(FFMPEG) $(FLAGS) -framerate 24 -i "$(WORK)/motion/f%05d.png" -i ../press/bloody-crystal-objects.mp4 \
	    -map 0:v:0 -map 1:a:0 -t 6 $(H264) -preset slow -crf 15 -g 48 -c:a copy renders/Pelagic-Pez.mp4

live: build
	./pelagic 1152 15 0 145 "$(WORK)/live" live
	cmp "$(WORK)/live/f00000.png" "$(WORK)/live/f00144.png"
	$(FFMPEG) $(FLAGS) -framerate 24 -i "$(WORK)/live/f%05d.png" -frames:v 144 $(VIDEO) -preset slow -crf 21 -g 48 "$(MEDIA)/pelagic.mp4"
	cwebp -quiet -q 91 "$(WORK)/live/f00000.png" -o "$(MEDIA)/cover.webp"
	$(FFMPEG) $(FLAGS) -i "$(WORK)/live/f00000.png" -q:v 3 -frames:v 1 "$(MEDIA)/social.jpg"

portrait: build
	./pelagic 864 10 0 145 "$(WORK)/portrait" portrait
	cmp "$(WORK)/portrait/f00000.png" "$(WORK)/portrait/f00144.png"
	$(FFMPEG) $(FLAGS) -framerate 24 -i "$(WORK)/portrait/f%05d.png" -frames:v 144 $(VIDEO) -preset slow -crf 20 -g 48 "$(MEDIA)/portrait.mp4"
	cwebp -quiet -q 91 "$(WORK)/portrait/f00000.png" -o "$(MEDIA)/portrait.webp"

poster: build
	mkdir -p ../press
	./pelagic 2048 40 0 1 "$(WORK)/poster" still
	cp "$(WORK)/poster/f00000.png" ../press/bloody-crystal-objects.png

close: build
	mkdir -p ../press
	./pelagic 1600 40 132 133 "$(WORK)/close" close
	cwebp -quiet -q 90 "$(WORK)/close/f00132.png" -o ../press/detail.webp
