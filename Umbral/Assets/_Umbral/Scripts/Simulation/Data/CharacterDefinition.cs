using System;
using System.Collections.Generic;

namespace Umbral.Combat
{
    /// <summary>Rasgo propio que se potencia durante la Resonancia.</summary>
    public enum ResonanceTrait
    {
        ContrasAmplias,   // EJE: ventana de contra más amplia; una contra restaura Firmeza
        ArmaduraPesada,   // BASTIÓN: sus acciones Fuerte/Impacto ganan un impacto de armadura
    }

    [Serializable]
    public class MoveBinding
    {
        public CombatButton Button;
        public DirectionSlot Direction;
        public string ActionId;

        public MoveBinding() { }

        public MoveBinding(CombatButton button, DirectionSlot direction, string actionId)
        {
            Button = button;
            Direction = direction;
            ActionId = actionId;
        }
    }

    /// <summary>Datos de un luchador. Los números del graybox son hipótesis (brief §4.3).</summary>
    [Serializable]
    public class CharacterDefinition
    {
        public string Id;
        public string DisplayName;

        // Cuerpo
        public int MaxHealth = 1000;
        public float BodyRadius = 0.4f;
        public float BodyHeight = 1.8f;
        public float Weight = 1f;          // multiplica la gravedad en el aire y divide el empuje recibido

        // Locomoción (m/s)
        public float WalkForward = 2.6f;
        public float WalkBack = 2.0f;
        public float SideWalk = 1.6f;

        // Esquiva lateral
        public int DodgeTicks = 22;
        public int DodgeInvulnStart = 3;
        public int DodgeInvulnEnd = 14;
        public float DodgeDistance = 1.3f;

        // Paso atrás
        public int BackstepTicks = 20;
        public float BackstepDistance = 1.6f;

        // Defensa
        public int MaxFirmeza = 100;
        public int ParryWindow = 5;
        public int ParryWhiffRecovery = 16;
        public int ParryStunOnAttacker = 28;

        // Resonancia
        public ResonanceTrait Trait;
        public int ResonanceSafeTicks = 300;   // 5 s
        public int ResonanceRiskyTicks = 600;  // 10 s

        public List<ActionDefinition> Actions = new List<ActionDefinition>();
        public List<MoveBinding> Moves = new List<MoveBinding>();

        // Acciones de sistema (por id)
        public string ResonanceActivationId;
        public string DescargaId;
        public string DefinitivaId;
        public string ImpulsoId;

        [NonSerialized] private Dictionary<string, ActionDefinition> _byId;

        public ActionDefinition GetAction(string id)
        {
            if (string.IsNullOrEmpty(id)) return null;
            if (_byId == null || _byId.Count != Actions.Count)
            {
                _byId = new Dictionary<string, ActionDefinition>();
                foreach (var a in Actions)
                {
                    if (a != null && !string.IsNullOrEmpty(a.Id)) _byId[a.Id] = a;
                }
            }
            return _byId.TryGetValue(id, out var action) ? action : null;
        }

        /// <summary>Busca la acción asignada a un botón y dirección; si no hay variante direccional, usa la neutral.</summary>
        public ActionDefinition ResolveMove(CombatButton button, DirectionSlot direction)
        {
            MoveBinding neutral = null;
            foreach (var m in Moves)
            {
                if (m.Button != button) continue;
                if (m.Direction == direction) return GetAction(m.ActionId);
                if (m.Direction == DirectionSlot.Neutral) neutral = m;
            }
            return neutral != null ? GetAction(neutral.ActionId) : null;
        }

        /// <summary>Comprueba que la definición es coherente. Devuelve la lista de problemas (vacía si es válida).</summary>
        public List<string> Validate()
        {
            var problems = new List<string>();
            var ids = new HashSet<string>();
            foreach (var a in Actions)
            {
                if (a == null) { problems.Add("Acción nula"); continue; }
                if (string.IsNullOrEmpty(a.Id)) problems.Add("Acción sin Id");
                else if (!ids.Add(a.Id)) problems.Add($"Id duplicado: {a.Id}");
                if (a.Startup < 1) problems.Add($"{a.Id}: Startup debe ser >= 1");
                if (a.Active < 0 || a.Recovery < 0) problems.Add($"{a.Id}: Active/Recovery negativos");
                if (a.Hits > 1 && a.HitInterval <= 0) problems.Add($"{a.Id}: multi-impacto sin HitInterval");
                foreach (var r in a.CancelInto)
                {
                    if (GetAction(r.ActionId) == null) problems.Add($"{a.Id}: cancelación a acción inexistente {r.ActionId}");
                }
            }
            foreach (var m in Moves)
            {
                if (GetAction(m.ActionId) == null) problems.Add($"Movimiento {m.Button}/{m.Direction} apunta a acción inexistente {m.ActionId}");
            }
            foreach (var sys in new[] { ResonanceActivationId, DescargaId, DefinitivaId, ImpulsoId })
            {
                if (GetAction(sys) == null) problems.Add($"Acción de sistema inexistente: {sys}");
            }
            return problems;
        }
    }
}
