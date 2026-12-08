# THE BONE PHONE: starter program for the Hip Bone (Raspberry Pi Pico 2 + touch e-paper screen)
# Free to use and change: MIT licence (see LICENSE in the project).
# Save this on the Pico as main.py and it starts by itself when the phone is switched on.
#
# This starter checks the two volume buttons and the modem. It does not draw on the
# screen or read the touch yet: Waveshare gives example code for their touch screen
# (see the links on thebonephone.co.uk). Add their driver file to the Pico, then call
# it from show() below. Check the pins against the wiring list on the website too.

from machine import Pin, UART
import time

VOL_UP = Pin(14, Pin.IN, Pin.PULL_UP)     # reads 0 when pressed
VOL_DOWN = Pin(15, Pin.IN, Pin.PULL_UP)

modem = UART(0, baudrate=115200, tx=Pin(0), rx=Pin(1))
modem_power = Pin(4, Pin.OUT, value=0)    # this pin "presses" the modem's power button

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

def show(*lines):
    print(*lines)                         # replace with drawing on the screen

show("Starting...")
modem_on()
show("Modem says:", at("AT"))             # a healthy modem answers OK

while True:
    if VOL_UP.value() == 0:
        show("Volume up")
        time.sleep_ms(300)
    if VOL_DOWN.value() == 0:
        show("Volume down")
        time.sleep_ms(300)
    time.sleep_ms(20)
