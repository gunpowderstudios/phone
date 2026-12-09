# Funny Bone: build it in four stages

> Still being tested: nobody has built this phone yet, so every time below is an estimate. Stop at any stage and you still have something that works, like a treehouse: even with just a floor, you can sit in it.
> Licence: MIT, see LICENSE. A learning project, not a certified product.

The same stages work for the Foot Bone (same brain, screen and keypad).

## Stage 1: brain, screen and keys (about 3 to 4 sessions of 45 to 60 min)
Goal: press a key and see it on the screen. USB power only, no battery, no modem.
**Parts:** Raspberry Pi Pico 2 with headers, 2.7in e-paper module, 15 tactile switches, perfboard, thin wire, USB cable, a computer with Thonny.
1. Push the Pico into the back of the screen module.
2. Solder the 15 switches in 5 rows x 3 columns, one wire per row and one per column (8 wires). Like a street map: the Pico checks each street and avenue to find which crossing you pressed.
3. Rows to GP16-GP20, columns to GP21, GP22, GP26.
4. Put MicroPython on the Pico and save `code/funny-and-foot-bone/main.py` as `main.py` on it.
5. Press a key in Thonny and watch its name appear.

**Passed when** every key prints its own name and the screen shows your own words.
**Watch for:** a key that prints nothing is usually a loose row or column wire; two keys that print as one means two wires touching.

## Stage 2: power and case (about 2 to 3 sessions)
Goal: runs on its own battery inside the printed case. An adult handles the battery.
**Parts:** LiPo charger board, 1200 mAh LiPo battery, slide switch, Schottky diode, two small buttons, the printed case and keycaps.
1. Print the case and keycaps from the STL on thebonephone.co.uk.
2. Wire battery to charger board, with the power switch in the battery wire.
3. Switched power to the Pico VSYS pin through the diode (a one-way door for electricity: it stops USB power flowing back into the battery).
4. Volume buttons to GP6 and GP7.
5. Fit the keypad behind the front plate, plug in USB-C, check the charger light.

**Passed when** it starts from the battery alone and the keys still work.
**Safety:** charge only through the charger board, never touch the battery wires together, unplug at once if anything gets hot, smells or puffs up.

## Stage 3: the modem and the first call (about 3 to 5 sessions)
Goal: make a real call. The hardest stage: work in pairs, with an adult checking each wire before power goes on.
**Before this stage:** test that your modem and SIM can make a voice call at all (see "Buy in this order" below).
**Parts:** 4G modem and antenna (the A7682E is a bare chip that needs an adapter board; a ready-made modem board that lists voice or VoLTE support is easier), level shifter (3.3 V to 1.8 V, a translator between two friends who speak at different volumes), NPN transistor and 1 kilohm resistor, large capacitor, nano SIM, 28 mm speaker, MEMS microphone.
1. Power the modem with short, thick wires and the capacitor right beside it (it is a thirsty guest: it needs a whole glass of power at once).
2. Serial through the level shifter: Pico GP0 to modem RXD, Pico GP1 from modem TXD.
3. GP4 through the resistor to the transistor that presses the modem power key.
4. Fit the SIM and antenna.
5. Run the starter program: the modem should answer `AT` with OK.
6. Connect speaker and microphone, dial, press CALL.

**Passed when** someone answers and you can hear each other.
**Watch for:** restarts when dialling (thin or long power wires); modem never answers (swapped serial wires, missing ground); no signal or no voice (check the SIM works in a normal phone and the network supports voice over 4G).
**Open risk:** voice calls are untested on any Bone Phone so far. SIMCom's page does not confirm voice for the A7682E, UK 3G is switched off, so calls need 4G Calling (VoLTE) or the old 2G network (switch-off 2029 to 2033).

## Stage 4: finish and show it off (about 1 to 2 sessions)
Tuck the wires in flat like a small suitcase, close the case, pick a colour or draw your own shape in the Workshop, share a photo with #BonePhone. Then tinker: change a word in the program, save, replug, watch it change. Ideas: a menu, a call timer, your own ringtone.

## Buy in this order
1. **Brain, screen and keys (about 30 pounds).** Pico 2, e-paper screen and keypad parts. Safest buys, and a working gadget even if you stop here.
2. **Test a modem before you buy the rest.** Get a ready-made 4G modem board that lists voice or VoLTE support, put your own SIM in it, and check it can make and receive a voice call on your network.
3. **Battery, charger, speaker and microphone.** Only once calls work. A grown-up handles the battery.

If you know a better way to make this, tell us: this is early days and we want to learn.
