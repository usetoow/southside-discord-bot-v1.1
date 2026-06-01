const { REST, Routes, SlashCommandBuilder } = require('discord.js');
require('dotenv').config();

const commands = [
  new SlashCommandBuilder().setName('verificar').setDescription('Genera un código para enlazar tu cuenta de SA-MP'),

  new SlashCommandBuilder().setName('ban').setDescription('Banear jugador en SA-MP y Discord si está verificado')
    .addStringOption(o => o.setName('jugador').setDescription('Nombre_Apellido').setRequired(true))
    .addStringOption(o => o.setName('razon').setDescription('Razón').setRequired(true)),

  new SlashCommandBuilder().setName('kick').setDescription('Kickear jugador en SA-MP')
    .addStringOption(o => o.setName('jugador').setDescription('Nombre_Apellido').setRequired(true))
    .addStringOption(o => o.setName('razon').setDescription('Razón').setRequired(true)),

  new SlashCommandBuilder().setName('anunciar').setDescription('Enviar anuncio al servidor SA-MP')
    .addStringOption(o => o.setName('texto').setDescription('Texto del anuncio').setRequired(true)),

  new SlashCommandBuilder().setName('darcoins').setDescription('Dar coins a un jugador')
    .addStringOption(o => o.setName('jugador').setDescription('Nombre_Apellido').setRequired(true))
    .addIntegerOption(o => o.setName('cantidad').setDescription('Cantidad').setRequired(true)),

  new SlashCommandBuilder().setName('dardinero').setDescription('Dar dinero a un jugador')
    .addStringOption(o => o.setName('jugador').setDescription('Nombre_Apellido').setRequired(true))
    .addIntegerOption(o => o.setName('cantidad').setDescription('Cantidad').setRequired(true)),

  new SlashCommandBuilder().setName('jail').setDescription('Encarcelar jugador')
    .addStringOption(o => o.setName('jugador').setDescription('Nombre_Apellido').setRequired(true))
    .addIntegerOption(o => o.setName('minutos').setDescription('Minutos').setRequired(true))
    .addStringOption(o => o.setName('razon').setDescription('Razón').setRequired(true)),

  new SlashCommandBuilder().setName('mute').setDescription('Mutear jugador en SA-MP y Discord')
    .addStringOption(o => o.setName('jugador').setDescription('Nombre_Apellido').setRequired(true))
    .addIntegerOption(o => o.setName('minutos').setDescription('Minutos').setRequired(true))
    .addStringOption(o => o.setName('razon').setDescription('Razón').setRequired(true)),

  new SlashCommandBuilder().setName('unmute').setDescription('Desmutear jugador en SA-MP y Discord')
    .addStringOption(o => o.setName('jugador').setDescription('Nombre_Apellido').setRequired(true)),

  new SlashCommandBuilder().setName('syncnick').setDescription('Sincronizar apodo de un usuario verificado')
    .addUserOption(o => o.setName('usuario').setDescription('Usuario de Discord').setRequired(true))
].map(c => c.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.BOT_TOKEN);

(async () => {
  try {
    await rest.put(
      Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
      { body: commands }
    );
    console.log('Comandos slash cargados correctamente.');
  } catch (err) {
    console.error('Error cargando comandos:', err);
    process.exit(1);
  }
})();
