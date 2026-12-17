# LolitasNails

## Desarrollo local

```powershell
npm install
npm run dev
```

La página pública está en `/`, el acceso de clientes en `/cuenta.html` y el panel administrativo en `/admin.html`. Al iniciar sesión desde `/cuenta.html`, los clientes vuelven al inicio y las cuentas con el custom claim `admin: true` se redirigen al panel. Los clientes pueden volver a su espacio personal desde el enlace «Mi cuenta». El tema claro/oscuro del sitio y del panel comparte la preferencia guardada en el navegador.

## Cuentas y reservas

En Firebase Console, habilita **Authentication → Sign-in method → Email/Password** y publica las reglas de `database.rules.json` en Realtime Database. Con Firebase CLI configurado para este proyecto, puedes publicar las reglas con:

```powershell
firebase deploy --only database
```

El formulario de inicio de sesión permite solicitar un correo para restablecer la contraseña mediante Firebase Authentication. Los campos telefónicos muestran el prefijo chileno `+56`; la cuenta guarda el número en formato internacional y evita repetir el prefijo.

Al confirmar una reserva se muestra primero el aviso de éxito; el cliente puede elegir si quiere abrir WhatsApp para avisar al estudio.

Las reservas nuevas se guardan bajo el UID del cliente en Firebase; la disponibilidad también se consulta en Realtime Database, en `/availability`. El antiguo endpoint de SheetDB ya no responde (404), así que no se usa para consultar ni crear nuevas reservas. Las reservas previas no se asocian automáticamente a cuentas ni se importan.

El panel administrativo inicia sesión con Firebase Authentication y solo admite usuarios cuyo custom claim `admin` sea `true`. El correo `adminlolitas@gmail.com` aparece precargado en el formulario. Crea esa cuenta en Firebase Console con la contraseña deseada y asigna el custom claim desde un entorno de confianza con Firebase Admin SDK; nunca incluyas contraseñas ni credenciales de servicio en el frontend o el repositorio. La regla de escritura de `config` y la lectura global de reservas para el dashboard también exigen este claim. En el panel puedes elegir los días de la semana y las horas en que aceptas reservas; inicialmente todos los días siguen habilitados para conservar el comportamiento actual. El dashboard muestra citas de hoy y próximas, permite filtrar las próximas por día, y resume ingresos estimados y servicios más solicitados del mes, además de cuentas únicas con próximas reservas confirmadas. El acceso a Firebase ha respondido `Permission denied` durante las pruebas: hasta habilitar Email/Password, crear y autorizar la cuenta y publicar las reglas, el inicio de sesión, el dashboard, las reservas y la disponibilidad no estarán operativos.
