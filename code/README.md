# Starter programs for The Bone Phone

Small MicroPython programs to start from. Save the right one on your phone's board as `main.py` and it runs every time the phone switches on. Full steps are on https://thebonephone.co.uk (Parts list, "Software") and in the blueprint PDF.

- `funny-and-foot-bone/main.py`: Raspberry Pi Pico 2. Keypad, volume buttons, dial and hang up.
- `hip-bone/main.py`: Raspberry Pi Pico 2 with the touch screen. Volume buttons and modem check.
- `jaw-bone/main.py`: ESP32-S3 board. You fill in the pin numbers at the top first.

The Back Bone (Inkplate) and the Skull (Waveshare 4.3in) use the makers' own Arduino or MicroPython libraries, so there is no separate starter file.

These are starting points. The keypad and dialling logic was tested on a computer with pretend pins, but not yet on a real phone, so check the pins against the wiring list and tell us what you find.

Licence: MIT (see the LICENSE file in the project). Free to use, change and share.
