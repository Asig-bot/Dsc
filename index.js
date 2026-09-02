const {
    Client,
    GatewayIntentBits,
    REST,
    Routes
} = require('discord.js');

const profile = require('./profile.js');
const marks = require('./mark.js');
const warn = require('./warn.js');

const TOKEN = process.env.TOKEN;
const CLIENT_ID = '1544390003323314206';
const GUILD_ID = '1534633414227919090';

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

const commands = [
    profile.data.toJSON(),
    marks.data.toJSON(),
    ...warn.data.map(command => command.toJSON())
];

const rest = new REST({ version: '10' }).setToken(TOKEN);

client.once('clientReady', async () => {
    console.log(`Bot is online as ${client.user.tag}`);

    try {
        console.log('Registering commands...');

        await rest.put(
            Routes.applicationGuildCommands(
                CLIENT_ID,
                GUILD_ID
            ),
            {
                body: commands
            }
        );

        console.log('Commands registered.');
    } catch (error) {
        console.error(
            'Command registration error:',
            error
        );
    }
});

client.on('interactionCreate', async interaction => {
    try {
        // =========================
        // AUTOCOMPLETE
        // =========================

        if (interaction.isAutocomplete()) {
            if (warn.autocomplete) {
                await warn.autocomplete(interaction);
            }

            return;
        }

        // =========================
        // WARNING DROPDOWN
        // =========================

        if (interaction.isStringSelectMenu()) {
            if (
                interaction.customId.startsWith(
                    'unwarn_select_'
                )
            ) {
                // The actual dropdown processing is handled
                // by the collector inside warn.js.
                return;
            }

            return;
        }

        // =========================
        // SLASH COMMANDS
        // =========================

        if (!interaction.isChatInputCommand()) {
            return;
        }

        if (interaction.commandName === 'profile') {
            await profile.execute(interaction);
            return;
        }

        if (interaction.commandName === 'marks') {
            await marks.execute(interaction);
            return;
        }

        if (
            interaction.commandName === 'warn' ||
            interaction.commandName === 'unwarn' ||
            interaction.commandName === 'viewwarns'
        ) {
            await warn.execute(interaction);
            return;
        }

    } catch (error) {
        console.error(
            'Interaction error:',
            error
        );

        try {
            if (
                interaction.replied ||
                interaction.deferred
            ) {
                await interaction.followUp({
                    content:
                        'There was an error while executing this command.',
                    ephemeral: true
                });
            } else {
                await interaction.reply({
                    content:
                        'There was an error while executing this command.',
                    ephemeral: true
                });
            }
        } catch (replyError) {
            console.error(
                'Could not send error response:',
                replyError
            );
        }
    }
});

client.login(TOKEN)
    .catch(error => {
        console.error(
            'Login error:',
            error
        );
    });