# THE BONE PHONE: starter program for the Funny Bone and the Foot Bone
# Free to use and change: MIT licence (see LICENSE in the project).
# For a Raspberry Pi Pico 2 running MicroPython. Save this on the Pico as main.py
# and it starts by itself every time the phone is switched on.
#
# What it does, over and over:
#   1. looks at the keypad and the two volume buttons
#   2. builds up a phone number as you press the number keys
#   3. tells the modem (the part that talks to the mobile network) to dial or hang up
#
# The pin numbers (GP16, GP21 ...) are the ones in the wiring list on thebonephone.co.uk.
# If you wired something to a different pin, change the number here to match.

from machine import Pin, UART
import time

# ---------- the keypad: 5 rows x 3 columns ----------
# Each key is a switch between one ROW wire and one COLUMN wire.
# We switch on one row at a time and see which column notices.
ROWS = [Pin(p, Pin.OUT, value=1) for p in (16, 17, 18, 19, 20)]
COLS = [Pin(p, Pin.IN, Pin.PULL_UP) for p in (21, 22, 26)]
KEYS = [["CALL", "OK",  "END"],
        ["1",    "2",   "3"],
        ["4",    "5",   "6"],
        ["7",    "8",   "9"],
        ["*",    "0",   "#"]]

def read_key():
    """Return the name of the key being pressed, or None."""
    for r, row in enumerate(ROWS):
        row.value(0)                      # switch this row on (low)
        time.sleep_us(50)                 # give the wires a moment
        for c, col in enumerate(COLS):
            if col.value() == 0:          # a pressed key pulls its column low
                row.value(1)
                return KEYS[r][c]
        row.value(1)                      # switch the row off again
    return None

# ---------- the two volume buttons on the side ----------
VOL_UP = Pin(6, Pin.IN, Pin.PULL_UP)      # reads 0 when pressed
VOL_DOWN = Pin(7, Pin.IN, Pin.PULL_UP)

# ---------- the modem ----------
# GP0 / GP1 are the serial wires (UART0) to the modem.
modem = UART(0, baudrate=115200, tx=Pin(0), rx=Pin(1))
modem_power = Pin(4, Pin.OUT, value=0)    # this pin "presses" the modem's power button

def modem_on():
    modem_power.value(1)                  # the little transistor pulls PWRKEY low...
    time.sleep_ms(200)
    modem_power.value(0)                  # ...for a moment, like a quick button press
    time.sleep(3)                         # let the modem wake up

def at(command, wait_ms=500):
    """Send an AT command to the modem and return what it says back."""
    modem.write(command + "\r\n")
    time.sleep_ms(wait_ms)
    reply = modem.read()
    return reply.decode().strip() if reply else ""

# ---------- the screen ----------
def show(line1, line2=""):
    # For now we print to the computer so you can see it working in Thonny.
    # To draw on the e-paper screen, add Waveshare's driver for your screen to the Pico
    # (see the links on thebonephone.co.uk) and draw your text here instead.
    print(line1, line2)

# ---------- the phone ----------
number = ""

def press(key):
    global number
    if key in "0123456789*#" and len(key) == 1:
        number += key
        show("Dial:", number)
    elif key == "CALL" and number:
        show("Calling", number)
        at("ATD" + number + ";", 200)     # ATD = dial. The ; means a voice call.
    elif key == "END":
        at("ATH", 200)                    # ATH = hang up
        number = ""
        show("Ready")

show("Starting...")
modem_on()
show("Modem says:", at("AT"))             # a healthy modem answers OK
show("Ready")

last = None
while True:
    key = read_key()
    if key and key != last:               # only act when a key is first pressed
        press(key)
    last = key
    if VOL_UP.value() == 0:
        show("Volume up")
        time.sleep_ms(300)
    if VOL_DOWN.value() == 0:
        show("Volume down")
        time.sleep_ms(300)
    time.sleep_ms(20)
