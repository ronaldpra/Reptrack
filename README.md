# RepTrack

Aplicación personal de seguimiento de entrenamiento y musculación para Android. Funciona **100 % offline**: todos los datos se guardan localmente en SQLite, sin servidores ni servicios externos.

Funcionalidades previstas: registro de entrenamientos, rutinas, biblioteca de ejercicios, sobrecarga progresiva, estadísticas y gráficos, historial, rangos y logros, seguimiento corporal y fotografías de progreso.

> Estado actual: **fase 0 — entorno preparado**. Aún no hay funcionalidades; la pantalla inicial es una comprobación temporal del entorno (SQLite, iconos, SVG, animaciones).

## Tecnologías

| Área              | Tecnología                                                            |
| ----------------- | --------------------------------------------------------------------- |
| Base              | React Native 0.88, Expo SDK 58, TypeScript 6 (estricto)               |
| Navegación        | Expo Router (rutas tipadas)                                           |
| Persistencia      | Expo SQLite                                                           |
| Estado            | Zustand                                                               |
| UI                | React Native Reanimated 4, React Native SVG, Lucide React Native      |
| Nativo            | Expo Image Picker, Expo Notifications, Expo File System, Expo Sharing |
| Calidad de código | ESLint (eslint-config-expo) + Prettier                                |

## Requisitos del entorno

- Node.js ≥ 20 (probado con 24.14)
- npm ≥ 10 (probado con 11.11)
- Git
- Android Studio con Android SDK (API 36), Platform Tools (`adb`) y NDK
- JDK 17+ — se recomienda el JBR incluido en Android Studio
- Variables de entorno recomendadas:
  - `ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk`
  - `JAVA_HOME=C:\Program Files\Android\Android Studio\jbr`
- Dispositivo Android con depuración USB activada, o un emulador (AVD)

## Instalación

```bash
git clone <repo> RepTrack
cd RepTrack
npm install
```

## Comandos

| Comando                | Descripción                                        |
| ---------------------- | -------------------------------------------------- |
| `npm start`            | Inicia Metro (servidor de desarrollo)              |
| `npm run android`      | Compila el development build, lo instala y lo abre |
| `npm run typecheck`    | Comprueba tipos con `tsc --noEmit`                 |
| `npm run lint`         | ESLint                                             |
| `npm run format`       | Formatea con Prettier                              |
| `npm run format:check` | Verifica formato                                   |
| `npm run doctor`       | Ejecuta `expo-doctor`                              |

## Ejecutar en Android

RepTrack usa módulos nativos (SQLite, notificaciones…), así que se ejecuta como **development build**, no en Expo Go.

1. Conecta el móvil por USB (depuración USB activada) o arranca un emulador. Comprueba con `adb devices`.
2. Ejecuta:

   ```bash
   npm run android
   ```

   Esto genera `android/` (Continuous Native Generation), compila, instala la app y arranca Metro.

3. En siguientes sesiones, si no cambiaron dependencias nativas, basta con `npm start` y abrir la app instalada.

Compilación manual (más rápida, sólo la arquitectura del dispositivo):

```bash
npx expo prebuild --platform android
cd android
./gradlew assembleDebug -PreactNativeArchitectures=arm64-v8a
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb reverse tcp:8081 tcp:8081
cd .. && npm start
```

La carpeta `android/` es generada y está en `.gitignore`. La configuración nativa (paquete, permisos, plugins) se hace en `app.json`, nunca editando `android/` a mano.

## Estructura de carpetas

```
RepTrack/
├── app/                  # Rutas de Expo Router (cada archivo = pantalla)
│   ├── _layout.tsx       # Layout raíz: GestureHandler + SQLiteProvider + Stack
│   ├── index.tsx         # Pantalla temporal de comprobación del entorno
│   └── +not-found.tsx
├── src/                  # Código no-ruta (alias @/* → src/*)
│   ├── components/       # Componentes UI reutilizables
│   ├── constants/        # Tema, colores, constantes
│   ├── database/         # Conexión SQLite, migraciones, health check
│   ├── features/         # Módulos por funcionalidad (workouts, routines…)
│   ├── hooks/            # Hooks compartidos
│   ├── repositories/     # Acceso a datos (SQL) por entidad
│   ├── services/         # Lógica de dominio y servicios nativos
│   ├── stores/           # Stores de Zustand
│   ├── types/            # Tipos compartidos
│   └── utils/            # Utilidades puras
├── assets/               # Iconos, splash, imágenes
├── app.json              # Configuración Expo (Android, plugins, permisos)
├── eslint.config.js
├── .prettierrc.json
└── tsconfig.json
```

### Base de datos

- Archivo: `reptrack.db` (sandbox de la app).
- Al arrancar, `SQLiteProvider` ejecuta `migrateDbIfNeeded`: activa WAL y claves foráneas y aplica migraciones pendientes según `PRAGMA user_version`.
- Las migraciones se añaden en `src/database/migrations.ts` (lista ordenada; nunca modificar una ya publicada).

## Dependencias instaladas

**Producción**

| Paquete                        | Versión |
| ------------------------------ | ------- |
| expo                           | 58.1.3  |
| react                          | 19.3.0  |
| react-native                   | 0.88.2  |
| expo-router                    | 58.1.0  |
| expo-sqlite                    | 58.0.19 |
| zustand                        | 5.1.0   |
| react-native-reanimated        | 4.7.1   |
| react-native-worklets          | 0.13.0  |
| react-native-svg               | 15.16.0 |
| lucide-react-native            | 1.91.0  |
| expo-image-picker              | 58.0.10 |
| expo-notifications             | 58.1.11 |
| expo-file-system               | 58.0.18 |
| expo-sharing                   | 58.0.24 |
| expo-image                     | 58.0.19 |
| expo-constants                 | 58.0.16 |
| expo-font                      | 58.0.12 |
| expo-linking                   | 58.0.17 |
| expo-splash-screen             | 58.0.15 |
| expo-status-bar                | 58.0.6  |
| expo-system-ui                 | 58.0.7  |
| react-native-gesture-handler   | 3.3.0   |
| react-native-safe-area-context | 5.11.1  |
| react-native-screens           | 4.31.0  |

**Desarrollo**

| Paquete                | Versión |
| ---------------------- | ------- |
| typescript             | 6.0.3   |
| @types/react           | 19.3.3  |
| eslint                 | 9.39.5  |
| eslint-config-expo     | 58.0.4  |
| prettier               | 3.10.2  |
| eslint-config-prettier | 10.2.0  |
| eslint-plugin-prettier | 5.5.7   |
