using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;

namespace Umbral.Combat
{
    /// <summary>
    /// Telemetría de pruebas (brief §4.8): uso de acciones, resultados, duración de rondas y victorias.
    /// Se alimenta de los eventos de la simulación y se exporta a CSV.
    /// </summary>
    public sealed class CombatTelemetry
    {
        public sealed class ActionStats
        {
            public string CharacterId;
            public string ActionId;
            public int Uses;
            public int Hits;
            public int Blocked;
            public int Parried;
            public int Armored;
            public int Dodged;
            public int GuardBreaks;
            public int DamageDealt;
        }

        public sealed class RoundRecord
        {
            public int Round;
            public int DurationTicks;
            public int Winner;
            public string Character0;
            public string Character1;
        }

        private readonly Dictionary<string, ActionStats> _actions = new Dictionary<string, ActionStats>();
        public readonly List<RoundRecord> Rounds = new List<RoundRecord>();
        public readonly int[] Liberations = new int[2];
        public readonly int[] Resonances = new int[2];
        public readonly int[] ComboCaps = new int[2];

        public IEnumerable<ActionStats> Actions => _actions.Values;

        public void Record(in CombatEvent e, MatchSimulation sim)
        {
            switch (e.Type)
            {
                case CombatEventType.ActionStarted:
                    Get(sim.Fighters[e.Attacker].Def.Id, e.ActionId).Uses++;
                    break;
                case CombatEventType.HitResolved:
                {
                    var s = Get(sim.Fighters[e.Attacker].Def.Id, e.ActionId);
                    switch (e.Outcome)
                    {
                        case HitOutcome.Hit: s.Hits++; break;
                        case HitOutcome.Blocked: s.Blocked++; break;
                        case HitOutcome.Parried: s.Parried++; break;
                        case HitOutcome.Armored: s.Armored++; break;
                        case HitOutcome.Dodged: s.Dodged++; break;
                        case HitOutcome.GuardBreak: s.GuardBreaks++; break;
                    }
                    s.DamageDealt += e.Damage;
                    break;
                }
                case CombatEventType.Liberation:
                    Liberations[e.Attacker]++;
                    break;
                case CombatEventType.ResonanceStarted:
                    Resonances[e.Attacker]++;
                    break;
                case CombatEventType.ComboCapReached:
                    ComboCaps[e.Defender]++;
                    break;
                case CombatEventType.RoundEnded:
                    Rounds.Add(new RoundRecord
                    {
                        Round = sim.RoundNumber,
                        DurationTicks = sim.RoundElapsedTicks,
                        Winner = e.Winner,
                        Character0 = sim.Fighters[0].Def.Id,
                        Character1 = sim.Fighters[1].Def.Id,
                    });
                    break;
            }
        }

        private ActionStats Get(string characterId, string actionId)
        {
            string key = characterId + "/" + actionId;
            if (!_actions.TryGetValue(key, out var s))
            {
                s = new ActionStats { CharacterId = characterId, ActionId = actionId };
                _actions[key] = s;
            }
            return s;
        }

        /// <summary>Acciones con más del umbral del uso total de su personaje (candidatas a dominantes).</summary>
        public List<ActionStats> DominantActions(float threshold = 0.30f)
        {
            var result = new List<ActionStats>();
            foreach (var group in _actions.Values.GroupBy(a => a.CharacterId))
            {
                int total = group.Sum(a => a.Uses);
                if (total < 20) continue; // muy pocos datos
                result.AddRange(group.Where(a => a.Uses > total * threshold));
            }
            return result;
        }

        public string ToCsv()
        {
            var inv = CultureInfo.InvariantCulture;
            var sb = new StringBuilder();
            sb.AppendLine("section,character,action,uses,hits,blocked,parried,armored,dodged,guard_breaks,damage");
            foreach (var a in _actions.Values.OrderBy(a => a.CharacterId).ThenByDescending(a => a.Uses))
            {
                sb.AppendLine(string.Join(",", "action", a.CharacterId, a.ActionId,
                    a.Uses.ToString(inv), a.Hits.ToString(inv), a.Blocked.ToString(inv), a.Parried.ToString(inv),
                    a.Armored.ToString(inv), a.Dodged.ToString(inv), a.GuardBreaks.ToString(inv), a.DamageDealt.ToString(inv)));
            }
            sb.AppendLine();
            sb.AppendLine("section,round,duration_s,winner,p1,p2");
            foreach (var r in Rounds)
            {
                sb.AppendLine(string.Join(",", "round", r.Round.ToString(inv),
                    (r.DurationTicks / (float)CombatClock.TicksPerSecond).ToString("0.00", inv),
                    r.Winner.ToString(inv), r.Character0, r.Character1));
            }
            sb.AppendLine();
            sb.AppendLine("section,player,liberations,resonances,combo_caps_received");
            for (int i = 0; i < 2; i++)
            {
                sb.AppendLine(string.Join(",", "player", (i + 1).ToString(inv), Liberations[i].ToString(inv),
                    Resonances[i].ToString(inv), ComboCaps[i].ToString(inv)));
            }
            return sb.ToString();
        }
    }
}
