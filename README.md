# AYNI Artisan Gateway

Construir AYNI Marketplace desde cero.

Procede únicamente con la ETAPA 1.

IDENTIDAD VISUAL OFICIAL:
- Primario (Terracota): #C85A32
- Secundario (Verde oliva): #5F6F52
- Terciario (Marrón tierra): #5C3A28
- Neutro (Crema): #F3EDE2
- Títulos: Playfair Display
- Interfaz, navegación y textos: Plus Jakarta Sans

AUTENTICACIÓN Y ROLES EN SUPABASE / LOVABLE CLOUD:
- Habilitar backend / Supabase.
- Crear enum de roles: app_role ('buyer', 'artisan', 'admin').
- Tabla `profiles`:
  - id (UUID, PK, REFERENCES auth.users)
  - email (TEXT, NOT NULL)
  - full_name (TEXT, NOT NULL)
  - phone (TEXT, NOT NULL)
  - avatar_url (TEXT)
  - created_at, updated_at
- Tabla separada y segura `user_roles`:
  - id (UUID, PK)
  - user_id (UUID, NOT NULL REFERENCES auth.users ON DELETE CASCADE)
  - role (app_role NOT NULL DEFAULT 'buyer')
  - UNIQUE(user_id, role)
  - RLS seguro: el usuario solo lee sus propios roles o si es admin; no puede auto-asignarse roles arbitrariamente.
  - Función de seguridad security definer `has_role(user_id, role)` para consultas y RLS sin recursión.
- Tabla `artisan_workshops`:
  - id (UUID, PK)
  - user_id (UUID, UNIQUE, NOT NULL REFERENCES profiles(id) ON DELETE CASCADE)
  - workshop_name (TEXT, NOT NULL)
  - bio (TEXT, NOT NULL)
  - verification_status (TEXT DEFAULT 'pending')
  - created_at
- Trigger automático al registrarse para crear `profiles` y asignar el rol en `user_roles`, y si es artesano crear el registro inicial en `artisan_workshops`.

VALIDACIONES DE FORMULARIO:
- Teléfono: prefijo fijo visual +51 + exactamente 9 dígitos numéricos.
- Contraseña estricta:
  - mínimo 6 caracteres
  - al menos una mayúscula
  - al menos una minúscula
  - al menos un número
  - al menos un carácter especial

RUTAS Y VISTAS:
- `/` (Home inicial con la identidad de AYNI y accesos a login/registro)
- `/login` (Inicio de sesión con correo y contraseña)
- `/registro` (Pantalla de selección: Comprador o Artesano)
- `/registro/comprador` (Formulario de comprador con nombre, email, teléfono +51 y contraseña estricta; redirige a /mi-cuenta)
- `/registro/artesano` (Formulario de artesano con nombre, email, teléfono +51, contraseña, nombre del taller y descripción; redirige a /artesano)
- `/mi-cuenta` (Ruta protegida para compradores: muestra datos personales y rol)
- `/artesano` (Ruta protegida para artesanos: muestra datos del taller, estado de verificación pendiente y bienvenida)

PROTECCIÓN DE RUTAS:
- Componente `ProtectedRoute` que valide sesión activa y rol requerido.

IMPORTANTE:
- No implementes todavía las etapas 2, 3, 4, 5, 6, 7 ni 8.
- NO cargues todavía el Excel de 40 productos.
- NO generes productos ficticios.
- NO generes imágenes.
- NO agregues todavía las categorías, materiales, técnicas ni productos.
- NO implementes todavía carrito, pedidos ni pagos.
- Al finalizar la Etapa 1, detente y proporciona el resumen de tablas creadas, rutas creadas, validaciones, RLS, pruebas realizadas y problemas pendientes.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://artful-trades.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/c163266b-af8c-4bb9-b522-1bfcd30e6d7d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
