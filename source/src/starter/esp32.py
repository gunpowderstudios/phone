# THE BONE PHONE: starter program for the Jaw Bone (Waveshare ESP32-S3-Pico + modem)
# Free to use and change: MIT licence (see LICENSE in the project).
# MicroPython. Save this on the board as main.py and it starts when the phone is switched on.
#
# IMPORTANT: this board is NOT the same as a Raspberry Pi Pico, so the pin numbers on the
# website's wiring list (GP0, GP16 ...) are Pico numbers. Look at your board's pin diagram,
# pick pins for the jobs below, and put the numbers in. None means "not chosen yet".

from machine import Pin, UART
import time

MODEM_TX = None      # board pin that sends to the modem (through the level shifter)
MODEM_RX = None      # board pin that listens to the modem
MODEM_POWER = None   # board pin that "presses" the modem's power button
VOL_UP = None        # side button pins
VOL_DOWN = None

if None in (MODEM_TX, MODEM_RX, MODEM_POWER, VOL_UP, VOL_DOWN):
    raise SystemExit("Open main.py and fill in the pin numbers at the top first.")

modem = UART(1, baudrate=115200, tx=Pin(MODEM_TX), rx=Pin(MODEM_RX))
modem_power = Pin(MODEM_POWER, Pin.OUT, value=0)
up = Pin(VOL_UP, Pin.IN, Pin.PULL_UP)       # reads 0 when pressed
down = Pin(VOL_DOWN, Pin.IN, Pin.PULL_UP)

def modem_on():
    modem_power.value(1)
    time.sleep_ms(200)
    modem_power.value(0)
    time.sleep(3)

def at(command, wait_ms=500):
    """Send an AT command to the modem and return what it says back."""
    modem.write(command + "\r\n")
    time.sleep_ms(wait_ms)
    reply = modem.read()
    return reply.decode().strip() if reply else ""

print("Starting...")
modem_on()
print("Modem says:", at("AT"))      # a healthy modem answers OK

while True:
    if up.value() == 0:
        print("Volume up")
        time.sleep_ms(300)
    if down.value() == 0:
        print("Volume down")
        time.sleep_ms(300)
    time.sleep_ms(20)
