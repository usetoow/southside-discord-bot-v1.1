const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const mysql = require('mysql2/promise');
require('dotenv').config();

const required = ['BOT_TOKEN', 'CLIENT_ID', 'GUILD_ID', 'DB_HOST', 'DB_USER', 'DB_PASS', 'DB_NAME'];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Falta configurar variable: ${key}`);
    process.exit(1);
  }
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]
});

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10
});

const ROLES = {
  verificado: process.env.ROLE_VERIFICADO,
  muted: process.env.ROLE_MUTED,
  owner: process.env.ROLE_OWNER,
  admin: process.env.ROLE_ADMIN,
  mod: process.env.ROLE_MOD
};

const CHANNELS = {
  admin: process.env.CHANNEL_LOG_ADMIN,
  sanciones: process.env.CHANNEL_LOG_SANCIONES,
  donadores: process.env.CHANNEL_LOG_DONADORES,
  verificacion: process.env.CHANNEL_LOG_VERIFICACION
};

function nowText() {
  return new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' });
}
function hasAnyRole(member, roles) { return roles.some(r => r && member.roles.cache.has(r)); }
function canMod(member) { return hasAnyRole(member, [ROLES.owner, ROLES.admin, ROLES.mod]); }
function canAdmin(member) { return hasAnyRole(member, [ROLES.owner, ROLES.admin]); }
function canOwner(member) { return hasAnyRole(member, [ROLES.owner]); }

function makeEmbed(title, fields) {
  return new EmbedBuilder()
    .setTitle(title)
    .setColor(0x2b6cff)
    .addFields(fields.filter(Boolean))
    .setFooter({ text: `SouthSide • ${nowText()}` });
}
async function logTo(channelId, embed) {
  if (!channelId) return;
  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (channel) await channel.send({ embeds: [embed] }).catch(() => {});
}
async function insertCommand(discordId, comando, objetivo = '', cantidad = 0, razon = '') {
  await pool.execute(
    `INSERT INTO discord_comandos (discord_id, comando, objetivo, cantidad, razon) VALUES (?, ?, ?, ?, ?)`,
    [discordId, comando, objetivo, cantidad, razon]
  );
}
async function getVerifiedByDiscord(discordId) {
  const [rows] = await pool.execute('SELECT * FROM discord_verificados WHERE discord_id = ? LIMIT 1', [discordId]);
  return rows[0] || null;
}
async function getVerifiedByName(nombre) {
  const [rows] = await pool.execute('SELECT * FROM discord_verificados WHERE nombre_apellido = ? LIMIT 1', [nombre]);
  return rows[0] || null;
}
async function syncNickname(guild, discordId, nombre) {
  const member = await guild.members.fetch(discordId).catch(() => null);
  if (!member) return false;
  await member.setNickname(nombre).catch(() => {});
  if (ROLES.verificado) await member.roles.add(ROLES.verificado).catch(() => {});
  return true;
}

client.once('ready', async () => {
  console.log(`SouthSide Bot conectado como ${client.user.tag}`);
  await pool.query('SELECT 1');
  console.log('MySQL conectado correctamente.');
  setInterval(processGameBans, 5000);
  setInterval(processGameMutes, 5000);
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  try {
    const member = await interaction.guild.members.fetch(interaction.user.id);
    const cmd = interaction.commandName;

    if (cmd === 'verificar') {
      const existing = await getVerifiedByDiscord(interaction.user.id);
      if (existing) return interaction.reply({ content: `Ya estás verificado como **${existing.nombre_apellido}**.`, ephemeral: true });

      const code = `SS-${Math.floor(10000 + Math.random() * 90000)}`;
      await pool.execute('INSERT INTO discord_pendientes (discord_id, codigo) VALUES (?, ?)', [interaction.user.id, code]);
      await logTo(CHANNELS.verificacion, makeEmbed('Verificación iniciada', [
        { name: 'Discord', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Código', value: `\`${code}\``, inline: true },
        { name: 'Uso en SA-MP', value: `\`/vdiscord ${code}\`` }
      ]));
      return interaction.reply({ content: `Tu código es **${code}**. Entra al servidor SA-MP y usa: \`/vdiscord ${code}\``, ephemeral: true });
    }

    if (cmd === 'syncnick') {
      if (!canAdmin(member)) return interaction.reply({ content: 'No tienes acceso a este comando.', ephemeral: true });
      const user = interaction.options.getUser('usuario');
      const verified = await getVerifiedByDiscord(user.id);
      if (!verified) return interaction.reply({ content: 'Ese usuario no está verificado.', ephemeral: true });
      await syncNickname(interaction.guild, user.id, verified.nombre_apellido);
      return interaction.reply(`✅ Apodo sincronizado: **${verified.nombre_apellido}**`);
    }

    if (['kick', 'jail', 'mute', 'unmute'].includes(cmd) && !canMod(member)) return interaction.reply({ content: 'No tienes acceso a este comando.', ephemeral: true });
    if (['ban', 'anunciar'].includes(cmd) && !canAdmin(member)) return interaction.reply({ content: 'No tienes acceso a este comando.', ephemeral: true });
    if (['darcoins', 'dardinero'].includes(cmd) && !canOwner(member)) return interaction.reply({ content: 'No tienes acceso a este comando.', ephemeral: true });

    if (cmd === 'ban') {
      const jugador = interaction.options.getString('jugador');
      const razon = interaction.options.getString('razon');
      await insertCommand(interaction.user.id, 'ban', jugador, 0, razon);
      const verified = await getVerifiedByName(jugador);
      if (verified?.discord_id) {
        const target = await interaction.guild.members.fetch(verified.discord_id).catch(() => null);
        if (target && target.bannable) await target.ban({ reason: `Ban SA-MP: ${razon}` }).catch(() => {});
      }
      await logTo(CHANNELS.sanciones, makeEmbed('SANCIONADO', [
        { name: 'Tipo', value: 'Ban juego + Discord', inline: true },
        { name: 'Jugador', value: jugador, inline: true },
        { name: 'Admin', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Razón', value: razon }
      ]));
      return interaction.reply(`✅ Ban enviado para **${jugador}**.`);
    }

    if (cmd === 'kick') {
      const jugador = interaction.options.getString('jugador');
      const razon = interaction.options.getString('razon');
      await insertCommand(interaction.user.id, 'kick', jugador, 0, razon);
      await logTo(CHANNELS.sanciones, makeEmbed('SANCIONADO', [
        { name: 'Tipo', value: 'Kick', inline: true },
        { name: 'Jugador', value: jugador, inline: true },
        { name: 'Admin', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Razón', value: razon }
      ]));
      return interaction.reply(`✅ Kick enviado para **${jugador}**.`);
    }

    if (cmd === 'anunciar') {
      const texto = interaction.options.getString('texto');
      await insertCommand(interaction.user.id, 'anunciar', '', 0, texto);
      await logTo(CHANNELS.admin, makeEmbed('ADMIN LOG', [
        { name: 'Comando', value: '/anunciar', inline: true },
        { name: 'Admin', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Texto', value: texto }
      ]));
      return interaction.reply('✅ Anuncio enviado al servidor.');
    }

    if (cmd === 'darcoins' || cmd === 'dardinero') {
      const jugador = interaction.options.getString('jugador');
      const cantidad = interaction.options.getInteger('cantidad');
      await insertCommand(interaction.user.id, cmd, jugador, cantidad, '');
      await logTo(cmd === 'darcoins' ? CHANNELS.donadores : CHANNELS.admin, makeEmbed(
        cmd === 'darcoins' ? 'DONADOR' : 'ADMIN LOG',
        [
          { name: 'Comando', value: `/${cmd}`, inline: true },
          { name: 'Nombre_Apellido', value: jugador, inline: true },
          { name: 'Cantidad', value: String(cantidad), inline: true },
          { name: 'Admin', value: `<@${interaction.user.id}>`, inline: true }
        ]
      ));
      return interaction.reply(`✅ ${cmd} enviado: **${jugador}** | **${cantidad}**.`);
    }

    if (cmd === 'jail' || cmd === 'mute') {
      const jugador = interaction.options.getString('jugador');
      const minutos = interaction.options.getInteger('minutos');
      const razon = interaction.options.getString('razon');
      await insertCommand(interaction.user.id, cmd, jugador, minutos, razon);

      if (cmd === 'mute') {
        const verified = await getVerifiedByName(jugador);
        if (verified?.discord_id && ROLES.muted) {
          const target = await interaction.guild.members.fetch(verified.discord_id).catch(() => null);
          if (target) await target.roles.add(ROLES.muted).catch(() => {});
        }
      }

      await logTo(CHANNELS.sanciones, makeEmbed('SANCIONADO', [
        { name: 'Tipo', value: cmd === 'jail' ? 'Jail' : 'Mute juego + Discord', inline: true },
        { name: 'Jugador', value: jugador, inline: true },
        { name: 'Tiempo', value: `${minutos} minutos`, inline: true },
        { name: 'Admin', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Razón', value: razon }
      ]));
      return interaction.reply(`✅ ${cmd} enviado para **${jugador}**.`);
    }

    if (cmd === 'unmute') {
      const jugador = interaction.options.getString('jugador');
      await insertCommand(interaction.user.id, 'unmute', jugador, 0, '');
      const verified = await getVerifiedByName(jugador);
      if (verified?.discord_id && ROLES.muted) {
        const target = await interaction.guild.members.fetch(verified.discord_id).catch(() => null);
        if (target) await target.roles.remove(ROLES.muted).catch(() => {});
      }
      await logTo(CHANNELS.sanciones, makeEmbed('SANCIONADO', [
        { name: 'Tipo', value: 'Unmute juego + Discord', inline: true },
        { name: 'Jugador', value: jugador, inline: true },
        { name: 'Admin', value: `<@${interaction.user.id}>`, inline: true }
      ]));
      return interaction.reply(`✅ Unmute enviado para **${jugador}**.`);
    }

  } catch (err) {
    console.error(err);
    const msg = 'Error interno del bot. Revisa logs de Railway.';
    if (interaction.replied || interaction.deferred) await interaction.followUp({ content: msg, ephemeral: true }).catch(() => {});
    else await interaction.reply({ content: msg, ephemeral: true }).catch(() => {});
  }
});

async function processGameBans() {
  const [rows] = await pool.execute('SELECT * FROM discord_baneos WHERE procesado = 0 LIMIT 10');
  const guild = await client.guilds.fetch(process.env.GUILD_ID).catch(() => null);
  if (!guild) return;
  for (const row of rows) {
    let discordId = row.discord_id;
    if (!discordId) {
      const verified = await getVerifiedByName(row.nombre_apellido);
      discordId = verified?.discord_id || '';
    }
    if (discordId) {
      const member = await guild.members.fetch(discordId).catch(() => null);
      if (member && member.bannable) await member.ban({ reason: `Ban SA-MP: ${row.razon}` }).catch(() => {});
    }
    await logTo(CHANNELS.sanciones, makeEmbed('SANCIONADO', [
      { name: 'Tipo', value: 'Ban desde juego + Discord', inline: true },
      { name: 'Jugador', value: row.nombre_apellido, inline: true },
      { name: 'Admin', value: row.admin || 'Sistema', inline: true },
      { name: 'Razón', value: row.razon || 'Sin razón' }
    ]));
    await pool.execute('UPDATE discord_baneos SET procesado = 1 WHERE id = ?', [row.id]);
  }
}

async function processGameMutes() {
  const [rows] = await pool.execute('SELECT * FROM discord_muteos WHERE procesado = 0 LIMIT 10');
  const guild = await client.guilds.fetch(process.env.GUILD_ID).catch(() => null);
  if (!guild) return;
  for (const row of rows) {
    let discordId = row.discord_id;
    if (!discordId) {
      const verified = await getVerifiedByName(row.nombre_apellido);
      discordId = verified?.discord_id || '';
    }
    if (discordId && ROLES.muted) {
      const member = await guild.members.fetch(discordId).catch(() => null);
      if (member) await member.roles.add(ROLES.muted).catch(() => {});
    }
    await logTo(CHANNELS.sanciones, makeEmbed('SANCIONADO', [
      { name: 'Tipo', value: 'Mute desde juego + Discord', inline: true },
      { name: 'Jugador', value: row.nombre_apellido, inline: true },
      { name: 'Tiempo', value: `${row.minutos} minutos`, inline: true },
      { name: 'Admin', value: row.admin || 'Sistema', inline: true },
      { name: 'Razón', value: row.razon || 'Sin razón' }
    ]));
    await pool.execute('UPDATE discord_muteos SET procesado = 1 WHERE id = ?', [row.id]);
    if (row.minutos > 0 && discordId && ROLES.muted) {
      setTimeout(async () => {
        const freshGuild = await client.guilds.fetch(process.env.GUILD_ID).catch(() => null);
        const member = freshGuild ? await freshGuild.members.fetch(discordId).catch(() => null) : null;
        if (member) await member.roles.remove(ROLES.muted).catch(() => {});
        await pool.execute('UPDATE discord_muteos SET expirado = 1 WHERE id = ?', [row.id]).catch(() => {});
      }, row.minutos * 60 * 1000);
    }
  }
}

client.login(process.env.BOT_TOKEN);
