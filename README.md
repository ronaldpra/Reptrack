# RepTrack

Aplicación personal de seguimiento de entrenamiento y musculación para Android. Funciona **100 % offline**: todos los datos se guardan localmente en SQLite, sin servidores, cuentas ni servicios externos.

## Funcionalidades

- **Entrenamiento en vivo**: series con peso, repeticiones y RIR; última sesión visible; un toque repite lo anterior; superseries; sustituir o añadir ejercicios; temporizador de descanso con aviso local; pausa; recuperación automática si la app se cierra.
- **Sobrecarga progresiva** (doble progresión): peso sugerido con su motivo y estado del ejercicio (progresando, estable, posible estancamiento). Nunca se aplica sin confirmación.
- **Rutinas**: plantillas (Push Pull Legs, Torso/Pierna, Full Body, Arnold) o desde cero, días con día de la semana, arrastrar y soltar, series, rango de repeticiones, descanso, RIR y notas.
- **Biblioteca** de 85 ejercicios con instrucciones, consejos y errores frecuentes; búsqueda, filtros y ejercicios propios con imagen.
- **Estadísticas**: generales, por ejercicio (1RM estimado, récords), por grupo muscular, mapa muscular, calendario y evolución del peso corporal, con filtro por periodos.
- **Rangos y logros**: rango por ejercicio con estándares transparentes, experiencia, niveles y 21 logros.
- **Perfil corporal**: medidas, fotos de progreso con comparación por fechas.
- **Copias de seguridad** en JSON con suma de verificación, fusión sin duplicados o reemplazo completo.

## Tecnologías

| Área         | Tecnología                                                                  |
| ------------ | --------------------------------------------------------------------------- |
| Base         | React Native 0.88, Expo SDK 58, TypeScript 6 (estricto), React Compiler     |
| Navegación   | Expo Router (rutas tipadas)                                                 |
| Persistencia | Expo SQLite (datos), `expo-sqlite/kv-store` (preferencias)                  |
| Estado       | Zustand                                                                     |
| UI           | Reanimated 4, Gesture Handler 3, React Native SVG, Lucide                   |
| Nativo       | Image Picker, Notifications, File System, Sharing, Document Picker, Haptics |
| Calidad      | ESLint, Prettier, Jest (`jest-expo`; BD probada con `node:sqlite`)          |

## Requisitos

- Node.js ≥ 22.5 (las pruebas de base de datos usan `node:sqlite`; probado con 24.14)
- Para compilar en local: Android Studio con SDK (API 36), Platform Tools y JDK 17 (el JBR de Android Studio). Para compilar en la nube basta una cuenta gratuita de Expo.

```bash
npm install
```

## Comandos

| Comando             | Descripción                                                  |
| ------------------- | ------------------------------------------------------------ |
| `npm start`         | Metro (servidor de desarrollo)                               |
| `npm run android`   | Compila, instala y abre la app en el móvil o emulador        |
| `npm run check`     | Tipos + lint + formato + pruebas (ejecutar antes de subir)   |
| `npm test`          | Pruebas unitarias e integración con SQLite                   |
| `npm run typecheck` | `tsc --noEmit`                                               |
| `npm run lint`      | ESLint                                                       |
| `npm run format`    | Prettier                                                     |
| `npm run doctor`    | `expo-doctor`                                                |
| `npm run icons`     | Regenera icono, icono adaptativo y splash (sin dependencias) |
| `npm run build:apk` | APK instalable con EAS (perfil `preview`)                    |

> Si `npm run lint` informa de un import inexistente tras crear archivos, borra `.expo/cache/eslint`.

## Ejecutar en el móvil (desarrollo)

RepTrack usa módulos nativos, así que **no funciona en Expo Go**.

1. Activa la depuración USB, conecta el móvil y comprueba `adb devices`.
2. `npm run android`. Genera `android/` (Continuous Native Generation, en `.gitignore`), compila, instala y arranca Metro.
3. Después, si no cambian dependencias nativas, basta con `npm start`.

La configuración nativa se hace en `app.json`; nunca se edita `android/` a mano.

## Generar el APK

**En la nube con EAS** (no necesita Android Studio):

```bash
npx eas-cli@latest login            # cuenta gratuita de Expo
npm run build:apk                   # = eas build -p android --profile preview
```

Al terminar, EAS muestra un enlace y un QR para descargar el `.apk` e instalarlo (permite "instalar apps desconocidas"). Perfiles en `eas.json`: `preview` → APK; `production` → AAB (Play Store).

**En local** (con Android Studio instalado):

```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

Sin un keystore propio, el APK release local se firma con la clave de depuración: válido para uso personal, no para publicar. Para actualizar la app sin perder datos, instala siempre APKs firmados con la misma clave (EAS la conserva por ti).

## Arquitectura

```
app/                        Rutas (cada archivo = pantalla)
├── _layout.tsx             Raíz: SQLite, migraciones, guardas onboarding/tabs, ErrorBoundary
├── onboarding/             Asistente inicial
├── (tabs)/                 Inicio · Rutinas · Entrenar · Progreso · Perfil
├── exercises/              Biblioteca, ficha, editor y selector
└── workout/                Sesión en vivo y resumen
src/
├── components/ui|charts    Componentes reutilizables y gráficos SVG
├── database/               Migraciones, catálogo de ejercicios (seed), init
├── repositories/           SQL por entidad (único lugar con consultas)
├── features/               Lógica pura por dominio (progresión, stats, rangos, backup…) + componentes
├── services/               Módulos nativos (imágenes, notificaciones, backup, hápticos)
├── stores/                 Zustand (estado de UI; SQLite es la fuente de verdad)
└── theme/ utils/ types/
scripts/generate-icons.mjs  Rasterizador del icono
```

### Datos

- `reptrack.db` en el almacenamiento privado de la app. Unidades internas: kg y cm (la conversión a lb/in es solo de presentación). Instantes en ISO UTC; días en `YYYY-MM-DD` local.
- Migraciones en `src/database/migrations/` (`PRAGMA user_version`; nunca editar una publicada). Cada migración es atómica.
- Claves foráneas y restricciones `CHECK` en todo el esquema: una serie completada siempre tiene peso y repeticiones, solo puede haber un entrenamiento en curso y una rutina activa, una medida por día.
- Rangos y logros son **derivados**: se recalculan del historial (`syncGamification`) al terminar un entrenamiento, al editar perfil o medidas y al importar.
- Datos de demostración: opcionales (Perfil → Datos), marcados con `is_demo = 1` y nombre «Demo ·», con aviso visible y borrado en un toque.

## Pruebas

`npm test` ejecuta lógica pura y repositorios contra el esquema real en SQLite en memoria (`node:sqlite`): migraciones, restricciones, flujo completo de entrenamiento, récords, progresión, estadísticas, rangos y copias de seguridad.
