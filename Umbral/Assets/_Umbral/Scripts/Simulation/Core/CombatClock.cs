namespace Umbral.Combat
{
    /// <summary>
    /// Reloj de combate a frecuencia fija. Convierte el tiempo real de cada frame en un número
    /// entero de ticks de simulación, de modo que las ventanas de combate no dependen de los FPS.
    /// </summary>
    public sealed class CombatClock
    {
        public const int TicksPerSecond = 60;
        public const double TickDuration = 1.0 / TicksPerSecond;
        public const float TickSeconds = 1f / TicksPerSecond;

        /// <summary>Máximo de ticks por frame para evitar la "espiral de la muerte" tras un parón.</summary>
        public int MaxTicksPerAdvance = 5;

        private double _accumulator;

        public long TotalTicks { get; private set; }

        /// <summary>Fracción [0,1) del siguiente tick ya transcurrida; sirve para interpolar la presentación.</summary>
        public float Alpha => (float)(_accumulator / TickDuration);

        public int Advance(double deltaSeconds)
        {
            if (deltaSeconds < 0) deltaSeconds = 0;
            _accumulator += deltaSeconds;

            // Pequeña tolerancia para que 60 frames de 1/60 s den exactamente 60 ticks.
            int ticks = (int)((_accumulator + 1e-9) / TickDuration);
            if (ticks > MaxTicksPerAdvance)
            {
                ticks = MaxTicksPerAdvance;
                _accumulator = 0;
            }
            else
            {
                _accumulator -= ticks * TickDuration;
                if (_accumulator < 0) _accumulator = 0;
            }

            TotalTicks += ticks;
            return ticks;
        }

        public void Reset()
        {
            _accumulator = 0;
            TotalTicks = 0;
        }
    }
}
