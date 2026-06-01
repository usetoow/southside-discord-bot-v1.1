# SouthSide Discord Bot FINAL

Ya viene conectado con:

- CLIENT_ID
- GUILD_ID
- IDs de roles
- IDs de canales de logs
- MySQL

## Instalación

1. Sube estos archivos a GitHub.
2. En Railway despliega el repo.
3. Copia las variables del archivo `.env` a Railway Variables.
4. Ejecuta `schema.sql` en phpMyAdmin.
5. En Railway usa Start Command:

```bash
npm start
```

6. Para registrar comandos slash ejecuta una vez:

```bash
npm run deploy
```

## Invitar bot

https://discord.com/oauth2/authorize?client_id=1510807028619022416&scope=bot%20applications.commands&permissions=8

## Nota importante

El token fue compartido en chat. Cuando confirme que funciona, restablécelo en Discord Developer Portal -> Bot -> Restablecer token, y cambia BOT_TOKEN en Railway.
