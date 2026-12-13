# Carrier board: plan and spec (draft)

**Status: a plan, not a finished PCB design.** Nothing here has been laid out in PCB software or checked by an electronics engineer. It is written so that a factory or engineer can quote it and design the board.

## The idea

Today every module is joined with loose wires. A carrier board is one printed circuit board, like the base plate in a Lego set. Each module has a fixed spot and clicks into a connector, and the wires become copper tracks printed on the board. Result: no wiring mistakes, little or no soldering, one standard tray for the case to be designed around.

The 3D model on the `carrier-board` branch of the site shows the board in the exploded view (green plate, labelled "Carrier board").

## Size and fixing

- Board outline: slightly smaller than the inside of the case (case width minus about 9 mm by case height minus about 11 mm). Ready-made models: Funny, Jaw and Hip use a 6 cm wide case; Back Bone is about 8.2 cm wide.
- Four M2 screw posts, one near each corner, fix the board to the back shell.
- Thickness is not a problem: the phones can be thicker if sockets need the room (about 2 to 3 mm extra).

## What plugs in where

| Module | Connector on the board |
|---|---|
| Brain: Raspberry Pi Pico 2 (Funny, Hip) or ESP32-S3-Pico (Jaw) | two rows of 20-pin female sockets, 2.54 mm pitch, 17.8 mm apart (Pico layout). The Back Bone has its brain on the screen board, so it has no sockets |
| Screen (e-paper) | flat-cable (FPC) socket, SPI. Pin count depends on the screen module, check the data sheet |
| Keypad (15 keys) | one 8-pin socket or 2.54 mm header for the key grid, or the key pads printed directly on the board |
| 4G modem A7682E | the bare module is a 19.6 x 19.6 mm castellated chip, so either a small adapter board plugs in, or the chip is soldered to the carrier by the factory |
| Level shifter (3.3 V to 1.8 V), NPN transistor, diode | placed on the carrier board by the factory (small parts) |
| Battery (LiPo 1200 mAh) | 2-pin JST socket on the charger section |
| Charger (LiPo Amigo style, USB-C) | on the board, or a plug-in module |
| Power and volume switches | two small switches soldered at the board edge, or a connector to the side buttons |
| Speaker 28 mm | 2-pin socket |
| Microphone (MEMS) | 3-pin socket |

## The connections (copied from the Wiring page)

These are the nets the board must carry. They are the same 24 wires used when hand-wiring, so the board and the Wiring page stay in step.

### Power

| # | From | To | Signal |
|---|---|---|---|
| p1 | Battery + | LiPo Amigo, battery + | about 3.0 to 4.2 V |
| p2 | Battery + (second wire spliced on) | Power switch, in | battery voltage |
| p3 | Power switch, out | Small-parts board, power rail | switched battery voltage |
| p4 | Power rail | A7682E VBAT (pins 34, 35) | 3.4 to 4.2 V, peaks up to 2 A |
| p5 | Rail via Schottky diode | Pico VSYS (pin 39) | battery voltage minus about 0.3 V |
| g1 | Battery − | Small-parts board GND | 0 V |
| g2 | GND | A7682E GND (several pins) | 0 V |
| g3 | GND | Pico GND (pin 38) | 0 V |
| g4 | GND | Volume switches, common side | 0 V |

### Modem control

| # | From | To | Signal |
|---|---|---|---|
| s1 | Pico GP0 (pin 1), UART0 TX | Level shifter, 3.3 V side | 3.3 V logic |
| s2 | Level shifter, 1.8 V side | A7682E RXD (pin 2) | 1.8 V logic |
| s3 | A7682E TXD (pin 1) | Level shifter, 1.8 V side | 1.8 V logic |
| s4 | Level shifter, 3.3 V side | Pico GP1 (pin 2), UART0 RX | 3.3 V logic |
| s5 | Pico GP4 (pin 6) | NPN base, through about 1 kΩ | 3.3 V pulse |
| s6 | NPN collector (emitter to GND) | A7682E PWRKEY (pin 39) | pulled low for a short pulse |
| s7 | A7682E VDD_EXT (pin 40) | Level shifter, 1.8 V reference | 1.8 V out |
| s8 | Pico 3V3 OUT (pin 36) | Level shifter, 3.3 V reference | 3.3 V out |

### Audio

| # | From | To | Signal |
|---|---|---|---|
| a1 | Microphone OUT | A7682E MICP (pin 9) | analogue audio |
| a2 | A7682E MICN (pin 10) | Microphone GND | 0 V |
| a3 | Level shifter board 3.3 V | Microphone VCC | 3.3 V |
| a4 | A7682E SPK1P (pin 11) | Speaker + | analogue audio |
| a5 | A7682E SPK1N (pin 12) | Speaker − | analogue audio |

### Buttons and keys

| # | From | To | Signal |
|---|---|---|---|
| b1 | Volume + switch | Pico GP6 (pin 9) | high, low when pressed |
| b2 | Volume − switch | Pico GP7 (pin 10) | high, low when pressed |
| k1 | Keypad switch grid, 8 wires | Pico GP16 to GP22 and GP26 | 3.3 V logic |

## Rules of thumb for the designer

- The modem draws short peaks of up to 2 A at 3.4 to 4.2 V, so the power tracks to it must be wide and short, with a capacitor beside it.
- The modem talks at 1.8 V and the Pico at 3.3 V, hence the level shifter.
- Keep the antenna end of the modem clear of copper and away from the battery.

## Open questions

- One board for all the keypad models, or a separate board per model?
- Are the brain and modem pre-soldered by the factory, or does the maker push them in?
- Does the school-kit version leave the modem off entirely (cheaper, no SIM needed)?
- Check pin counts and sizes against the data sheets of the exact screen and modules chosen.
