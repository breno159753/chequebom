# ChequeBom — Gerar o APK no CMD do Windows 11

## 1. Instalar só na primeira vez
- Node.js LTS: https://nodejs.org — depois confira no CMD: `node -v` e `npm -v`
- Android Studio: https://developer.android.com/studio — instale, abra uma vez e deixe ele baixar o Android SDK
- Java 17: o Android Studio já traz. Se o CMD reclamar de Java, rode antes:
  ```
  set JAVA_HOME=C:\Program Files\Android\Android Studio\jbr
  set ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk
  ```

## 2. Baixar o projeto no CMD
```
git clone https://github.com/bruno89753/chequebom.git
cd chequebom
npm install
npm run build
npx cap sync android
```

## 3. Gerar o APK — opção A (recomendada, pelo Android Studio)
```
npx cap open android
```
No Android Studio: menu **Build > Build App Bundle(s) / APK(s) > Build APK(s)**.
Quando terminar, clique em **locate**. O APK está em:
```
android\app\build\outputs\apk\debug\app-debug.apk
```

## 4. Gerar o APK — opção B (só pelo CMD, sem abrir o Studio)
```
cd android
gradlew.bat assembleDebug
```
O APK sai no mesmo lugar: `android\app\build\outputs\apk\debug\app-debug.apk`

## 5. Instalar no celular
Copie o `app-debug.apk` para o celular, toque nele e autorize **instalar de fontes desconhecidas**.
Depois é só abrir o ChequeBom, que já conecta no Supabase.
