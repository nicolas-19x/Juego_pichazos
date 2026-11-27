using System.IO;
using UnityEditor;
using UnityEditor.PackageManager;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
#if UMBRAL_URP
using UnityEngine.Rendering.Universal;
#endif

namespace Umbral.EditorTools
{
    /// <summary>
    /// Configuración automática del proyecto al abrirlo por primera vez:
    ///  1) instala los paquetes "core" que dependen de la versión del editor (URP, Test Framework),
    ///  2) crea y asigna el asset de URP, 3) activa el espacio de color lineal,
    ///  4) genera la escena del graybox y la añade a Build Settings.
    /// Se puede repetir desde el menú "Umbral > Configurar proyecto".
    /// </summary>
    [InitializeOnLoad]
    public static class UmbralProjectSetup
    {
        private const string ScenePath = "Assets/_Umbral/Scenes/Graybox.unity";
        private const string SettingsFolder = "Assets/_Umbral/Settings";
        private const string SessionKey = "Umbral.SetupRan";

        private static readonly string[] CorePackages =
        {
            "com.unity.render-pipelines.universal",
            "com.unity.test-framework",
        };

        static UmbralProjectSetup()
        {
            if (Application.isBatchMode || SessionState.GetBool(SessionKey, false)) return;
            SessionState.SetBool(SessionKey, true);
            EditorApplication.delayCall += () =>
            {
                if (EditorApplication.isPlayingOrWillChangePlaymode) return;
                if (NeedsSetup()) Run();
            };
        }

        private static bool NeedsSetup()
        {
#if UMBRAL_URP
            bool pipelineReady = GraphicsSettings.defaultRenderPipeline != null;
#else
            bool pipelineReady = false;
#endif
            return !pipelineReady || !File.Exists(ScenePath) || PlayerSettings.colorSpace != ColorSpace.Linear;
        }

        [MenuItem("Umbral/Configurar proyecto")]
        public static void Run()
        {
#if !UMBRAL_URP
            InstallCorePackages();
            return;
#else
            PlayerSettings.colorSpace = ColorSpace.Linear;
            EnsurePipeline();
            EnsureScene();
            AssetDatabase.SaveAssets();
            Debug.Log("[Umbral] Proyecto configurado. Abre Assets/_Umbral/Scenes/Graybox.unity y pulsa Play.");
#endif
        }

        [MenuItem("Umbral/Abrir escena Graybox")]
        public static void OpenGraybox()
        {
            if (!File.Exists(ScenePath)) EnsureScene();
            EditorSceneManager.OpenScene(ScenePath);
        }

        private static void InstallCorePackages()
        {
            Debug.Log("[Umbral] Instalando paquetes core para esta versión del editor: " + string.Join(", ", CorePackages) +
                      ". Al terminar, Unity recompilará y la configuración continuará sola.");
            // Sin versión: el Package Manager elige la versión que corresponde a este editor.
            Client.AddAndRemove(CorePackages, null);
            SessionState.SetBool(SessionKey, false); // tras recompilar, se vuelve a comprobar
        }

#if UMBRAL_URP
        private static void EnsurePipeline()
        {
            if (GraphicsSettings.defaultRenderPipeline != null) return;

            Directory.CreateDirectory(SettingsFolder);
            string rendererPath = SettingsFolder + "/Umbral_Renderer.asset";
            string pipelinePath = SettingsFolder + "/Umbral_URP.asset";

            var asset = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(pipelinePath);
            if (asset == null)
            {
                try
                {
                    var rendererData = ScriptableObject.CreateInstance<UniversalRendererData>();
                    AssetDatabase.CreateAsset(rendererData, rendererPath);
                    asset = UniversalRenderPipelineAsset.Create(rendererData);
                    asset.supportsHDR = true;
                    asset.msaaSampleCount = 4;
                    asset.shadowDistance = 40f;
                    AssetDatabase.CreateAsset(asset, pipelinePath);
                }
                catch (System.Exception ex)
                {
                    Debug.LogWarning("[Umbral] No se pudo crear el asset de URP automáticamente (" + ex.Message + "). " +
                                     "Créalo a mano: Assets > Create > Rendering > URP Asset (with Universal Renderer) " +
                                     "y asígnalo en Project Settings > Graphics y en Quality. El graybox funciona igualmente.");
                    return;
                }
            }

            GraphicsSettings.defaultRenderPipeline = asset;
            int current = QualitySettings.GetQualityLevel();
            for (int i = 0; i < QualitySettings.names.Length; i++)
            {
                QualitySettings.SetQualityLevel(i, false);
                QualitySettings.renderPipeline = asset;
            }
            QualitySettings.SetQualityLevel(current, false);
            Debug.Log("[Umbral] URP asignado: " + pipelinePath);
        }
#endif

        private static void EnsureScene()
        {
            if (File.Exists(ScenePath)) return;
            if (EditorSceneManager.GetActiveScene().isDirty && !EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;

            Directory.CreateDirectory(Path.GetDirectoryName(ScenePath));
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var go = new GameObject("Graybox");
            go.AddComponent<Umbral.Graybox.GrayboxBootstrap>();
            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            Debug.Log("[Umbral] Escena creada: " + ScenePath);
        }
    }
}
