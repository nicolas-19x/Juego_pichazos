using System;

namespace Umbral.Combat
{
    /// <summary>
    /// Vector 2D en el plano del suelo (X, Z). La simulación no depende de UnityEngine
    /// para poder probarse fuera del editor.
    /// </summary>
    [Serializable]
    public struct Vec2 : IEquatable<Vec2>
    {
        public float X;
        public float Z;

        public Vec2(float x, float z) { X = x; Z = z; }

        public static readonly Vec2 Zero = new Vec2(0f, 0f);

        public float Length => (float)Math.Sqrt(X * X + Z * Z);
        public float SqrLength => X * X + Z * Z;

        public Vec2 Normalized
        {
            get
            {
                float len = Length;
                return len > 1e-5f ? new Vec2(X / len, Z / len) : Zero;
            }
        }

        /// <summary>Perpendicular a la izquierda (vista desde arriba, Y hacia arriba, sistema de Unity).</summary>
        public Vec2 PerpLeft => new Vec2(-Z, X);

        public static float Dot(Vec2 a, Vec2 b) => a.X * b.X + a.Z * b.Z;
        public static float Distance(Vec2 a, Vec2 b) => (a - b).Length;

        public static Vec2 operator +(Vec2 a, Vec2 b) => new Vec2(a.X + b.X, a.Z + b.Z);
        public static Vec2 operator -(Vec2 a, Vec2 b) => new Vec2(a.X - b.X, a.Z - b.Z);
        public static Vec2 operator -(Vec2 a) => new Vec2(-a.X, -a.Z);
        public static Vec2 operator *(Vec2 a, float s) => new Vec2(a.X * s, a.Z * s);
        public static Vec2 operator *(float s, Vec2 a) => new Vec2(a.X * s, a.Z * s);

        public bool Equals(Vec2 other) => X.Equals(other.X) && Z.Equals(other.Z);
        public override bool Equals(object obj) => obj is Vec2 other && Equals(other);
        public override int GetHashCode() => (X.GetHashCode() * 397) ^ Z.GetHashCode();
        public override string ToString() => $"({X:0.00}, {Z:0.00})";
    }

    /// <summary>Vector 3D mínimo para la cámara (sin depender de UnityEngine).</summary>
    [Serializable]
    public struct Vec3
    {
        public float X;
        public float Y;
        public float Z;

        public Vec3(float x, float y, float z) { X = x; Y = y; Z = z; }

        public static Vec3 FromGround(Vec2 g, float y) => new Vec3(g.X, y, g.Z);

        public static Vec3 operator +(Vec3 a, Vec3 b) => new Vec3(a.X + b.X, a.Y + b.Y, a.Z + b.Z);
        public static Vec3 operator -(Vec3 a, Vec3 b) => new Vec3(a.X - b.X, a.Y - b.Y, a.Z - b.Z);
        public static Vec3 operator *(Vec3 a, float s) => new Vec3(a.X * s, a.Y * s, a.Z * s);

        public override string ToString() => $"({X:0.00}, {Y:0.00}, {Z:0.00})";
    }

    public static class SimMath
    {
        public static float Clamp(float v, float min, float max) => v < min ? min : (v > max ? max : v);
        public static int Clamp(int v, int min, int max) => v < min ? min : (v > max ? max : v);

        /// <summary>Devuelve -1, 0 o 1 aplicando una zona muerta.</summary>
        public static sbyte Quantize(float v, float deadZone)
        {
            if (v > deadZone) return 1;
            if (v < -deadZone) return -1;
            return 0;
        }

        /// <summary>Rota un vector del plano alrededor del eje vertical (grados, sentido horario visto desde arriba).</summary>
        public static Vec2 RotateY(Vec2 v, float degrees)
        {
            double r = degrees * Math.PI / 180.0;
            float c = (float)Math.Cos(r);
            float s = (float)Math.Sin(r);
            // En Unity, rotar +grados en Y gira de Z hacia X.
            return new Vec2(v.X * c + v.Z * s, -v.X * s + v.Z * c);
        }
    }
}
