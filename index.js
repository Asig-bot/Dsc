const { Client, GatewayIntentBits, REST, Routes } = require('discord.js');
const profile = require('./profile.js');

const TOKEN = process.env.TOKEN;
const CLIENT_ID = '1544390003323314206';
const GUILD_ID = '1534633414227919090';

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

const commands = [
    profile.data.toJSON()
];

const rest = new REST({ version: '10' }).setToken(TOKEN);

client.once('clientReady', async () => {
    console.log(`Bot is online as ${client.user.tag}`);

    try {
        console.log('Registering commands...');

        await rest.put(
            Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
            { body: commands }
        );

        console.log('Commands registered.');
    } catch (error) {
        console.error('Command registration error:', error);
    }
});

client.login(TOKEN)
    .catch(error => console.error('Login error:', error));
