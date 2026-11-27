using Umbral.CameraMath;
using Umbral.Combat;
using UnityEngine;
#if UMBRAL_INPUT_SYSTEM && ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.Controls;
#endif

namespace Umbral.Graybox
{
    /// <summary>Teclas de herramientas del graybox.</summary>
    public enum GrayboxKey
    {
        CamLateral, CamDiorama, CamLibre, Hitboxes, ToggleCpu, Difficulty, DummyMode, ToggleTraining,
        ExportTelemetry, ToggleShake, ToggleHitStop, Reset, Pause, TrainingPanel, Help, Matchup,
    }

    /// <summary>
    /// Lee teclado y mandos y produce InputFrame relativos al rival.
    /// Usa el Input System si está activo; si no, el Input Manager antiguo (solo teclado).
    /// Las pulsaciones se acumulan entre ticks para que nunca se pierdan, aunque el juego vaya a más de 60 FPS.
    /// </summary>
    public sealed class GrayboxInput
    {
        public const float DeadZone = 0.35f;

        private readonly CombatButton[] _pressedAccum = new CombatButton[2];

        public bool UsingNewInputSystem
        {
            get
            {
#if UMBRAL_INPUT_SYSTEM && ENABLE_INPUT_SYSTEM
                return true;
#else
                return false;
#endif
            }
        }

        /// <summary>Lee los dispositivos este frame (llamar una vez por Update antes de avanzar la simulación).</summary>
        public void Poll()
        {
            for (int p = 0; p < 2; p++)
            {
                ReadRaw(p, out _, out _, out _, out var pressed);
                _pressedAccum[p] |= pressed;
            }
        }

        /// <summary>Construye la entrada de un tick para el jugador p y vacía sus pulsaciones acumuladas.</summary>
        public InputFrame BuildFrame(int p, Vector3 cameraRight, Vector3 cameraForward, Vec2 toOpponent)
        {
            ReadRaw(p, out var move, out var held, out _, out _);
            var right = new Vec2(cameraRight.x, cameraRight.z);
            var fwd = new Vec2(cameraForward.x, cameraForward.z);
            DuelCameraSolver.ScreenToDuel(move.x, move.y, right, fwd, toOpponent, DeadZone, out var forward, out var lateral);

            var frame = new InputFrame
            {
                Forward = forward,
                Lateral = lateral,
                Held = held,
                Pressed = _pressedAccum[p],
            };
            _pressedAccum[p] = CombatButton.None;
            return frame;
        }

        public void ClearPressed()
        {
            _pressedAccum[0] = CombatButton.None;
            _pressedAccum[1] = CombatButton.None;
        }

        /// <summary>Indica si el jugador p tiene algún dispositivo propio (para el texto de ayuda).</summary>
        public string DeviceLabel(int p)
        {
#if UMBRAL_INPUT_SYSTEM && ENABLE_INPUT_SYSTEM
            var pads = Gamepad.all;
            string pad = pads.Count > p ? " + " + pads[p].displayName : "";
            return (p == 0 ? "Teclado (WASD/JKL)" : "Teclado (flechas/numérico)") + pad;
#else
            return p == 0 ? "Teclado (WASD/JKL)" : "Teclado (flechas/numérico)";
#endif
        }

        // ------------------------------------------------------------------ Lectura de dispositivos

        private static void ReadRaw(int p, out Vector2 move, out CombatButton held, out bool any, out CombatButton pressed)
        {
            move = Vector2.zero;
            held = CombatButton.None;
            pressed = CombatButton.None;

#if UMBRAL_INPUT_SYSTEM && ENABLE_INPUT_SYSTEM
            var kb = Keyboard.current;
            if (kb != null)
            {
                if (p == 0)
                {
                    move += KeyAxis(kb.aKey, kb.dKey, kb.sKey, kb.wKey);
                    ReadKey(kb.jKey, CombatButton.Rapida, ref held, ref pressed);
                    ReadKey(kb.kKey, CombatButton.Fuerte, ref held, ref pressed);
                    ReadKey(kb.lKey, CombatButton.Poder, ref held, ref pressed);
                    ReadKey(kb.spaceKey, CombatButton.Guardia, ref held, ref pressed);
                    ReadKey(kb.iKey, CombatButton.Esquiva, ref held, ref pressed);
                    ReadKey(kb.oKey, CombatButton.Fuerte | CombatButton.Poder, ref held, ref pressed);
                }
                else
                {
                    move += KeyAxis(kb.leftArrowKey, kb.rightArrowKey, kb.downArrowKey, kb.upArrowKey);
                    ReadKey(kb.numpad1Key, CombatButton.Rapida, ref held, ref pressed);
                    ReadKey(kb.numpad2Key, CombatButton.Fuerte, ref held, ref pressed);
                    ReadKey(kb.numpad3Key, CombatButton.Poder, ref held, ref pressed);
                    ReadKey(kb.numpad0Key, CombatButton.Guardia, ref held, ref pressed);
                    ReadKey(kb.numpad5Key, CombatButton.Esquiva, ref held, ref pressed);
                    ReadKey(kb.numpad6Key, CombatButton.Fuerte | CombatButton.Poder, ref held, ref pressed);
                }
            }

            var pads = Gamepad.all;
            if (pads.Count > p)
            {
                var pad = pads[p];
                var stick = pad.leftStick.ReadValue();
                var dpad = pad.dpad.ReadValue();
                move += stick.sqrMagnitude > dpad.sqrMagnitude ? stick : dpad;
                ReadKey(pad.buttonWest, CombatButton.Rapida, ref held, ref pressed);
                ReadKey(pad.buttonNorth, CombatButton.Fuerte, ref held, ref pressed);
                ReadKey(pad.buttonEast, CombatButton.Poder, ref held, ref pressed);
                ReadKey(pad.rightShoulder, CombatButton.Guardia, ref held, ref pressed);
                ReadKey(pad.buttonSouth, CombatButton.Esquiva, ref held, ref pressed);
                ReadKey(pad.rightTrigger, CombatButton.Fuerte | CombatButton.Poder, ref held, ref pressed);
                ReadKey(pad.leftShoulder, CombatButton.Guardia | CombatButton.Esquiva, ref held, ref pressed);
                ReadKey(pad.leftTrigger, CombatButton.Poder | CombatButton.Esquiva, ref held, ref pressed);
            }
#elif ENABLE_LEGACY_INPUT_MANAGER
            if (p == 0)
            {
                move += LegacyAxis(KeyCode.A, KeyCode.D, KeyCode.S, KeyCode.W);
                LegacyKey(KeyCode.J, CombatButton.Rapida, ref held, ref pressed);
                LegacyKey(KeyCode.K, CombatButton.Fuerte, ref held, ref pressed);
                LegacyKey(KeyCode.L, CombatButton.Poder, ref held, ref pressed);
                LegacyKey(KeyCode.Space, CombatButton.Guardia, ref held, ref pressed);
                LegacyKey(KeyCode.I, CombatButton.Esquiva, ref held, ref pressed);
                LegacyKey(KeyCode.O, CombatButton.Fuerte | CombatButton.Poder, ref held, ref pressed);
            }
            else
            {
                move += LegacyAxis(KeyCode.LeftArrow, KeyCode.RightArrow, KeyCode.DownArrow, KeyCode.UpArrow);
                LegacyKey(KeyCode.Keypad1, CombatButton.Rapida, ref held, ref pressed);
                LegacyKey(KeyCode.Keypad2, CombatButton.Fuerte, ref held, ref pressed);
                LegacyKey(KeyCode.Keypad3, CombatButton.Poder, ref held, ref pressed);
                LegacyKey(KeyCode.Keypad0, CombatButton.Guardia, ref held, ref pressed);
                LegacyKey(KeyCode.Keypad5, CombatButton.Esquiva, ref held, ref pressed);
                LegacyKey(KeyCode.Keypad6, CombatButton.Fuerte | CombatButton.Poder, ref held, ref pressed);
            }
#endif
            any = held != CombatButton.None || move.sqrMagnitude > 0.01f;
            if (move.sqrMagnitude > 1f) move.Normalize();
        }

        public bool HotkeyDown(GrayboxKey key)
        {
#if UMBRAL_INPUT_SYSTEM && ENABLE_INPUT_SYSTEM
            var kb = Keyboard.current;
            if (kb == null) return false;
            switch (key)
            {
                case GrayboxKey.CamLateral: return kb.f1Key.wasPressedThisFrame;
                case GrayboxKey.CamDiorama: return kb.f2Key.wasPressedThisFrame;
                case GrayboxKey.CamLibre: return kb.f3Key.wasPressedThisFrame;
                case GrayboxKey.Hitboxes: return kb.f4Key.wasPressedThisFrame;
                case GrayboxKey.ToggleCpu: return kb.f5Key.wasPressedThisFrame;
                case GrayboxKey.Difficulty: return kb.f6Key.wasPressedThisFrame;
                case GrayboxKey.DummyMode: return kb.f7Key.wasPressedThisFrame;
                case GrayboxKey.ToggleTraining: return kb.f8Key.wasPressedThisFrame;
                case GrayboxKey.ExportTelemetry: return kb.f9Key.wasPressedThisFrame;
                case GrayboxKey.ToggleShake: return kb.f10Key.wasPressedThisFrame;
                case GrayboxKey.ToggleHitStop: return kb.f11Key.wasPressedThisFrame;
                case GrayboxKey.Reset: return kb.rKey.wasPressedThisFrame;
                case GrayboxKey.Pause: return kb.escapeKey.wasPressedThisFrame || kb.pKey.wasPressedThisFrame;
                case GrayboxKey.TrainingPanel: return kb.tabKey.wasPressedThisFrame;
                case GrayboxKey.Help: return kb.hKey.wasPressedThisFrame;
                case GrayboxKey.Matchup: return kb.cKey.wasPressedThisFrame;
            }
            return false;
#elif ENABLE_LEGACY_INPUT_MANAGER
            switch (key)
            {
                case GrayboxKey.CamLateral: return Input.GetKeyDown(KeyCode.F1);
                case GrayboxKey.CamDiorama: return Input.GetKeyDown(KeyCode.F2);
                case GrayboxKey.CamLibre: return Input.GetKeyDown(KeyCode.F3);
                case GrayboxKey.Hitboxes: return Input.GetKeyDown(KeyCode.F4);
                case GrayboxKey.ToggleCpu: return Input.GetKeyDown(KeyCode.F5);
                case GrayboxKey.Difficulty: return Input.GetKeyDown(KeyCode.F6);
                case GrayboxKey.DummyMode: return Input.GetKeyDown(KeyCode.F7);
                case GrayboxKey.ToggleTraining: return Input.GetKeyDown(KeyCode.F8);
                case GrayboxKey.ExportTelemetry: return Input.GetKeyDown(KeyCode.F9);
                case GrayboxKey.ToggleShake: return Input.GetKeyDown(KeyCode.F10);
                case GrayboxKey.ToggleHitStop: return Input.GetKeyDown(KeyCode.F11);
                case GrayboxKey.Reset: return Input.GetKeyDown(KeyCode.R);
                case GrayboxKey.Pause: return Input.GetKeyDown(KeyCode.Escape) || Input.GetKeyDown(KeyCode.P);
                case GrayboxKey.TrainingPanel: return Input.GetKeyDown(KeyCode.Tab);
                case GrayboxKey.Help: return Input.GetKeyDown(KeyCode.H);
                case GrayboxKey.Matchup: return Input.GetKeyDown(KeyCode.C);
            }
            return false;
#else
            return false;
#endif
        }

#if UMBRAL_INPUT_SYSTEM && ENABLE_INPUT_SYSTEM
        private static Vector2 KeyAxis(ButtonControl left, ButtonControl right, ButtonControl down, ButtonControl up)
        {
            float x = (right.isPressed ? 1f : 0f) - (left.isPressed ? 1f : 0f);
            float y = (up.isPressed ? 1f : 0f) - (down.isPressed ? 1f : 0f);
            return new Vector2(x, y);
        }

        private static void ReadKey(ButtonControl control, CombatButton buttons, ref CombatButton held, ref CombatButton pressed)
        {
            if (control == null) return;
            if (control.isPressed) held |= buttons;
            if (control.wasPressedThisFrame) pressed |= buttons;
        }
#elif ENABLE_LEGACY_INPUT_MANAGER
        private static Vector2 LegacyAxis(KeyCode left, KeyCode right, KeyCode down, KeyCode up)
        {
            float x = (Input.GetKey(right) ? 1f : 0f) - (Input.GetKey(left) ? 1f : 0f);
            float y = (Input.GetKey(up) ? 1f : 0f) - (Input.GetKey(down) ? 1f : 0f);
            return new Vector2(x, y);
        }

        private static void LegacyKey(KeyCode key, CombatButton buttons, ref CombatButton held, ref CombatButton pressed)
        {
            if (Input.GetKey(key)) held |= buttons;
            if (Input.GetKeyDown(key)) pressed |= buttons;
        }
#endif
    }
}
