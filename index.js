const {
    Client,
    GatewayIntentBits,
    REST,
    Routes
} = require('discord.js');

const profile = require('./profile.js');
const marks = require('./mark.js');
const warn = require('./warn.js');
const purge = require('./purge.js');

const {
    COMMAND_RANKS,
    hasCommandPermission
} = require('./permissions.js');

const TOKEN = process.env.TOKEN;
const CLIENT_ID = '1544390003323314206';
const GUILD_ID = '1534633414227919090';

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds
    ]
});

const commands = [
    profile.data.toJSON(),
    marks.data.toJSON(),
    purge.data.toJSON(),
    ...warn.data.map(command => command.toJSON())
];

const rest = new REST({
    version: '10'
}).setToken(TOKEN);

client.once('clientReady', async () => {
    console.log(
        `Bot is online as ${client.user.tag}`
    );

    try {
        console.log(
            'Registering commands...'
        );

        await rest.put(
            Routes.applicationGuildCommands(
                CLIENT_ID,
                GUILD_ID
            ),
            {
                body: commands
            }
        );

        console.log(
            'Commands registered.'
        );

    } catch (error) {
        console.error(
            'Command registration error:',
            error
        );
    }
});

client.on(
    'interactionCreate',
    async interaction => {

        try {

            // ==========================================
            // AUTOCOMPLETE
            // ==========================================

            if (interaction.isAutocomplete()) {

                if (warn.autocomplete) {
                    await warn.autocomplete(
                        interaction
                    );
                }

                return;
            }

            // ==========================================
            // SLASH COMMANDS
            // ==========================================

            if (
                !interaction.isChatInputCommand()
            ) {
                return;
            }

            const commandName =
                interaction.commandName;

            // ==========================================
            // RANK PERMISSION CHECK
            // ==========================================

            if (
                COMMAND_RANKS[commandName]
            ) {

                const member =
                    await interaction.guild
                        .members.fetch(
                            interaction.user.id
                        );

                if (
                    !hasCommandPermission(
                        member,
                        commandName
                    )
                ) {
                    return interaction.reply({
                        content:
                            '❌ You do not have the required rank to use this command.',
                        ephemeral: true
                    });
                }
            }

            // ==========================================
            // PROFILE
            // ==========================================

            if (
                commandName === 'profile'
            ) {
                await profile.execute(
                    interaction
                );

                return;
            }

            // ==========================================
            // MARKS
            // ==========================================

            if (
                commandName === 'marks'
            ) {
                await marks.execute(
                    interaction
                );

                return;
            }

            // ==========================================
            // PURGE
            // ==========================================

            if (
                commandName === 'purge'
            ) {
                await purge.execute(
                    interaction
                );

                return;
            }

            // ==========================================
            // WARN / UNWARN / VIEWWARNS
            // ==========================================

            if (
                commandName === 'warn' ||
                commandName === 'unwarn' ||
                commandName === 'viewwarns'
            ) {
                await warn.execute(
                    interaction
                );

                return;
            }

        } catch (error) {

            console.error(
                'Command error:',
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

            } catch {}
        }
    }
);

client.login(TOKEN)
    .catch(error => {
        console.error(
            'Login error:',
            error
        );
    });