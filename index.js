const { Client, GatewayIntentBits, REST, Routes } = require('discord.js');
const profile = require('./profile.js');

const TOKEN = 'MTU0NDM5MDAwMzMyMzMxNDIwNg.GtBGWb.u3LaGY9KmZIbt_BnMc1cF5aJPMfzlS8pGDeyMo';
const CLIENT_ID = '1544390003323314206';
const GUILD_ID = '1534633414227919090';

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

const commands = [
    profile.data.toJSON()
];

const rest = new REST({ version: '10' }).setToken(TOKEN);

(async () => {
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
})();

client.once('clientReady', () => {
    console.log(`Bot is online as ${client.user.tag}`);
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) {
        return;
    }

    if (interaction.commandName === 'profile') {
        try {
            await profile.execute(interaction);
        } catch (error) {
            console.error('Profile command error:', error);

            if (interaction.replied || interaction.deferred) {
                await interaction.followUp({
                    content: 'There was an error while executing this command.',
                    ephemeral: true
                });
            } else {
                await interaction.reply({
                    content: 'There was an error while executing this command.',
                    ephemeral: true
                });
            }
        }
    }
});

client.login(TOKEN)
    .catch(error => console.error('Login error:', error));