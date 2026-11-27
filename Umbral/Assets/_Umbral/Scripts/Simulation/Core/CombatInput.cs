using System;

namespace Umbral.Combat
{
    [Flags]
    public enum CombatButton
    {
        None = 0,
        Rapida = 1 << 0,
        Fuerte = 1 << 1,
        Poder = 1 << 2,
        Guardia = 1 << 3,
        Esquiva = 1 << 4,
    }

    /// <summary>
    /// Entrada de un luchador para un tick. La dirección ya llega relativa al rival:
    /// Forward = hacia el rival (+1) o alejándose (-1); Lateral = paso a su izquierda (+1) o derecha (-1).
    /// Pressed acumula las pulsaciones ocurridas desde el tick anterior (no se pierden entre frames).
    /// </summary>
    public struct InputFrame
    {
        public sbyte Forward;
        public sbyte Lateral;
        public CombatButton Held;
        public CombatButton Pressed;

        public static readonly InputFrame Empty = default;

        public bool IsHeld(CombatButton b) => (Held & b) == b;
        public bool WasPressed(CombatButton b) => (Pressed & b) != 0;

        public override string ToString() => $"F{Forward} L{Lateral} H[{Held}] P[{Pressed}]";
    }

    /// <summary>
    /// Buffer de entradas: recuerda en qué tick se pulsó cada botón para aceptar órdenes
    /// que llegan un poco antes de que el luchador pueda actuar. Cada pulsación se consume una sola vez.
    /// </summary>
    public sealed class InputBuffer
    {
        public const int DefaultWindow = 6;
        private const long Never = long.MinValue / 4;

        private static readonly CombatButton[] AllButtons =
        {
            CombatButton.Rapida, CombatButton.Fuerte, CombatButton.Poder, CombatButton.Guardia, CombatButton.Esquiva,
        };

        private readonly long[] _pressTick = new long[AllButtons.Length];

        public int Window = DefaultWindow;

        public InputBuffer() { Clear(); }

        public void Clear()
        {
            for (int i = 0; i < _pressTick.Length; i++) _pressTick[i] = Never;
        }

        public void Register(CombatButton pressed, long tick)
        {
            for (int i = 0; i < AllButtons.Length; i++)
            {
                if ((pressed & AllButtons[i]) != 0) _pressTick[i] = tick;
            }
        }

        public bool Has(CombatButton button, long tick)
        {
            int i = IndexOf(button);
            return i >= 0 && tick - _pressTick[i] <= Window && tick >= _pressTick[i];
        }

        /// <summary>Tick de la pulsación vigente, o null si no hay ninguna dentro de la ventana.</summary>
        public long? PressTick(CombatButton button, long tick)
        {
            int i = IndexOf(button);
            if (i < 0 || !Has(button, tick)) return null;
            return _pressTick[i];
        }

        public bool HasChord(CombatButton a, CombatButton b, long tick) => Has(a, tick) && Has(b, tick);

        public void Consume(CombatButton buttons)
        {
            for (int i = 0; i < AllButtons.Length; i++)
            {
                if ((buttons & AllButtons[i]) != 0) _pressTick[i] = Never;
            }
        }

        private static int IndexOf(CombatButton b)
        {
            for (int i = 0; i < AllButtons.Length; i++)
            {
                if (AllButtons[i] == b) return i;
            }
            return -1;
        }
    }
}
