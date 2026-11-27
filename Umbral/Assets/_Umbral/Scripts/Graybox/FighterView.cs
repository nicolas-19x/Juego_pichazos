using Umbral.Combat;
using UnityEngine;

namespace Umbral.Graybox
{
    /// <summary>
    /// Representación de un luchador en el graybox: cápsula, "nariz" de orientación, brazo que muestra
    /// preparación/activa/recuperación, anillo de guardia (Firmeza) y aura de Resonancia.
    /// Solo lee el estado de la simulación; nunca lo modifica.
    /// </summary>
    public sealed class FighterView
    {
        public readonly GameObject Root;

        private readonly Transform _body;
        private readonly Material _bodyMat;
        private readonly Transform _nose;
        private readonly Transform _arm;
        private readonly Material _armMat;
        private readonly Transform _guardRing;
        private readonly Material _guardMat;
        private readonly Transform _aura;
        private readonly Light _auraLight;
        private readonly Transform _hitbox;
        private readonly Material _hitboxMat;
        private readonly Renderer[] _renderers;

        private readonly Color _baseColor;
        private readonly float _radius;
        private readonly float _height;

        private Vector3 _prevPos;
        private Vector3 _currPos;
        private int _flashFrames;
        private float _shakeTime;

        public FighterView(Fighter fighter, Color baseColor, Transform parent)
        {
            _baseColor = baseColor;
            _radius = fighter.Def.BodyRadius;
            _height = fighter.Def.BodyHeight;

            Root = new GameObject($"P{fighter.Index + 1}_{fighter.Def.DisplayName}");
            Root.transform.SetParent(parent, false);

            var body = GrayboxVisuals.Primitive(PrimitiveType.Capsule, "Cuerpo", Root.transform, baseColor);
            _body = body.transform;
            _body.localScale = new Vector3(_radius * 2f, _height * 0.5f, _radius * 2f);
            _body.localPosition = new Vector3(0f, _height * 0.5f, 0f);
            _bodyMat = body.GetComponent<Renderer>().material;

            var nose = GrayboxVisuals.Primitive(PrimitiveType.Cube, "Orientacion", Root.transform, Color.Lerp(baseColor, Color.black, 0.5f));
            _nose = nose.transform;
            _nose.localScale = new Vector3(0.18f, 0.12f, 0.3f);
            _nose.localPosition = new Vector3(0f, _height * 0.82f, _radius + 0.05f);

            var arm = GrayboxVisuals.Primitive(PrimitiveType.Cube, "Brazo", Root.transform, Color.Lerp(baseColor, Color.white, 0.3f));
            _arm = arm.transform;
            _armMat = arm.GetComponent<Renderer>().material;

            var ring = GrayboxVisuals.TransparentPrimitive(PrimitiveType.Cylinder, "Guardia", Root.transform, new Color(0.3f, 0.9f, 1f, 0.35f));
            _guardRing = ring.transform;
            _guardMat = ring.GetComponent<Renderer>().material;

            var aura = GrayboxVisuals.TransparentPrimitive(PrimitiveType.Sphere, "Aura", Root.transform, new Color(1f, 0.85f, 0.3f, 0.18f));
            _aura = aura.transform;
            _aura.localPosition = new Vector3(0f, _height * 0.5f, 0f);
            _auraLight = aura.AddComponent<Light>();
            _auraLight.type = LightType.Point;
            _auraLight.range = 4f;
            _auraLight.intensity = 2f;
            _auraLight.color = new Color(1f, 0.8f, 0.3f);

            var hb = GrayboxVisuals.TransparentPrimitive(PrimitiveType.Sphere, "Hitbox", null, new Color(1f, 0f, 0f, 0.4f));
            hb.transform.SetParent(parent, false);
            _hitbox = hb.transform;
            _hitboxMat = hb.GetComponent<Renderer>().material;

            _renderers = Root.GetComponentsInChildren<Renderer>();
            _currPos = _prevPos = ToWorld(fighter.Position, fighter.Height);
        }

        public static Vector3 ToWorld(Vec2 p, float height) => new Vector3(p.X, height, p.Z);

        /// <summary>Llamar tras cada tick de simulación para guardar la posición previa (interpolación).</summary>
        public void OnTick(Fighter f)
        {
            _prevPos = _currPos;
            _currPos = ToWorld(f.Position, f.Height);
        }

        public void SnapTo(Fighter f)
        {
            _prevPos = _currPos = ToWorld(f.Position, f.Height);
        }

        public Vector3 InterpolatedPosition(float alpha) => Vector3.Lerp(_prevPos, _currPos, alpha);

        public void Flash(int frames) => _flashFrames = Mathf.Max(_flashFrames, frames);

        public void Shake(float seconds) => _shakeTime = Mathf.Max(_shakeTime, seconds);

        public void Render(Fighter f, MatchSimulation sim, float alpha, bool showHitboxes)
        {
            var pos = InterpolatedPosition(alpha);
            if (_shakeTime > 0f)
            {
                _shakeTime -= Time.deltaTime;
                pos += new Vector3(Random.Range(-0.04f, 0.04f), 0f, Random.Range(-0.04f, 0.04f));
            }
            Root.transform.position = pos;
            Root.transform.rotation = Quaternion.LookRotation(new Vector3(f.Facing.X, 0f, f.Facing.Z), Vector3.up);

            // Postura: derribado / levantándose / KO.
            float lie = 0f;
            if (f.State == FighterStateKind.Knockdown || f.State == FighterStateKind.KO) lie = 1f;
            else if (f.State == FighterStateKind.GetUp) lie = 1f - Mathf.Clamp01((float)f.StateTick / Mathf.Max(1, f.StateDuration));
            else if (f.State == FighterStateKind.Airborne) lie = 0.5f;
            _body.localRotation = Quaternion.Euler(-90f * lie, 0f, 0f);
            _body.localPosition = new Vector3(0f, Mathf.Lerp(_height * 0.5f, _radius, lie), -lie * _height * 0.3f);

            _bodyMat.color = BodyColor(f);
            UpdateArm(f);
            UpdateGuard(f);

            bool resonance = f.ResonanceActive;
            _aura.gameObject.SetActive(resonance);
            if (resonance)
            {
                float pulse = 1f + 0.08f * Mathf.Sin(Time.time * 10f);
                _aura.localScale = new Vector3(_radius * 3.2f, _height * 0.75f, _radius * 3.2f) * pulse;
            }

            // Parpadeo durante la invulnerabilidad.
            bool visible = !(f.InvulnTicks > 0 && f.InvulnTicks < 900 && (Time.frameCount / 3) % 2 == 0);
            foreach (var r in _renderers)
            {
                if (r != null && r.transform != _aura) r.enabled = visible;
            }

            UpdateHitbox(f, showHitboxes);

            if (_flashFrames > 0) _flashFrames--;
        }

        private Color BodyColor(Fighter f)
        {
            if (_flashFrames > 0) return Color.white;
            var c = _baseColor;
            switch (f.State)
            {
                case FighterStateKind.Action:
                    if (f.Action != null)
                    {
                        if (f.ActionTick <= f.Action.Startup) c = Color.Lerp(c, Color.yellow, 0.35f);
                        else if (f.Action.IsActiveAt(f.ActionTick)) c = Color.Lerp(c, Color.red, 0.55f);
                        else c = Color.Lerp(c, new Color(0.2f, 0.3f, 0.9f), 0.45f);
                    }
                    if (f.ArmorLeft > 0) c = Color.Lerp(c, new Color(1f, 0.75f, 0.1f), 0.5f);
                    break;
                case FighterStateKind.Hitstun:
                case FighterStateKind.Airborne:
                    c = Color.Lerp(c, Color.white, 0.45f);
                    break;
                case FighterStateKind.Blockstun:
                case FighterStateKind.Guard:
                    c = Color.Lerp(c, new Color(0.3f, 0.9f, 1f), 0.3f);
                    break;
                case FighterStateKind.GuardBroken:
                    c = Color.Lerp(c, Color.magenta, 0.6f);
                    break;
                case FighterStateKind.Stunned:
                case FighterStateKind.ParryRecovery:
                    c = Color.Lerp(c, new Color(0.6f, 0.2f, 0.9f), 0.6f);
                    break;
                case FighterStateKind.KO:
                    c = Color.Lerp(c, Color.black, 0.6f);
                    break;
                case FighterStateKind.Dodge:
                case FighterStateKind.Backstep:
                    c = Color.Lerp(c, Color.gray, 0.4f);
                    break;
            }
            return c;
        }

        private void UpdateArm(Fighter f)
        {
            var a = f.Action;
            if (f.State != FighterStateKind.Action || a == null || (!a.HasHitbox && !a.IsProjectile))
            {
                _arm.gameObject.SetActive(false);
                return;
            }
            _arm.gameObject.SetActive(true);

            // Extensión: se recoge en la preparación (anticipación), se extiende en la activa y vuelve en la recuperación.
            float reach = a.IsProjectile ? 0.8f : a.Reach;
            float ext;
            if (f.ActionTick <= a.Startup) ext = Mathf.Lerp(0.15f, 0.05f, (float)f.ActionTick / Mathf.Max(1, a.Startup));
            else if (a.IsActiveAt(f.ActionTick)) ext = reach;
            else ext = Mathf.Lerp(reach, 0.15f, (float)(f.ActionTick - a.LastActiveTick) / Mathf.Max(1, a.Recovery));

            float y = Mathf.Clamp(a.IsProjectile ? a.Projectile.Height : a.HitHeight, 0.3f, _height * 0.9f);
            float thickness = a.Intensity >= HitIntensity.Fuerte ? 0.24f : 0.16f;
            _arm.localScale = new Vector3(thickness, thickness, Mathf.Max(0.05f, ext));
            _arm.localPosition = new Vector3(0.1f, y, ext * 0.5f);
            _armMat.color = a.IsActiveAt(f.ActionTick) ? new Color(1f, 0.3f, 0.2f) : Color.Lerp(_baseColor, Color.white, 0.3f);
        }

        private void UpdateGuard(Fighter f)
        {
            bool guarding = f.State == FighterStateKind.Guard || f.State == FighterStateKind.Blockstun;
            _guardRing.gameObject.SetActive(guarding);
            if (!guarding) return;
            float ratio = Mathf.Clamp01(f.Firmeza / Mathf.Max(1, f.Def.MaxFirmeza));
            float size = _radius * 2f * (1.2f + 0.6f * ratio);
            _guardRing.localScale = new Vector3(size, 0.02f, size);
            _guardRing.localPosition = new Vector3(0f, _height * 0.55f, 0f);
            // El "escudo" se agrieta: pasa de cian a rojo al perder Firmeza. Destello dorado en la ventana de contra.
            var c = Color.Lerp(new Color(1f, 0.2f, 0.2f, 0.5f), new Color(0.3f, 0.9f, 1f, 0.35f), ratio);
            if (f.ParryWindowLeft > 0) c = new Color(1f, 0.9f, 0.3f, 0.6f);
            _guardMat.color = c;
        }

        private void UpdateHitbox(Fighter f, bool show)
        {
            var a = f.Action;
            bool visible = show && f.State == FighterStateKind.Action && a != null && a.HasHitbox && f.ActionTick <= a.LastActiveTick;
            _hitbox.gameObject.SetActive(visible);
            if (!visible) return;
            var center = f.Position + f.Facing * a.Reach;
            _hitbox.position = new Vector3(center.X, a.HitHeight, center.Z);
            _hitbox.localScale = Vector3.one * a.HitRadius * 2f;
            _hitboxMat.color = a.IsActiveAt(f.ActionTick) ? new Color(1f, 0.1f, 0.1f, 0.45f) : new Color(1f, 1f, 0.2f, 0.15f);
        }

        public void Destroy()
        {
            Object.Destroy(Root);
            if (_hitbox != null) Object.Destroy(_hitbox.gameObject);
        }
    }
}
