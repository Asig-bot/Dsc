const {
    Client,
    GatewayIntentBits,
    REST,
    Routes,
    MessageFlags
} = require('discord.js');

const profile = require('./profile.js');
const marks = require('./mark.js');
const warn = require('./warn.js');
const purge = require('./purge.js');
const ban = require('./ban.js');
const kick = require('./kick.js');
const timeout = require('./timeout.js');

const lock = require('./lock.js');
const history = require('./history.js');
const modlogs = require('./modlogs.js');
const cases = require('./cases.js');
const staffhistory = require('./staffhistory.js');
const notes = require('./notes.js');

const {
    COMMAND_RANKS,
    hasCommandPermission
} = require('./permissions.js');

const TOKEN = process.env.TOKEN;

const CLIENT_ID = '1544390003323314206';
const GUILD_ID = '1534633414227919090';

if (!TOKEN) {
    console.error('❌ TOKEN environment variable is missing.');
    process.exit(1);
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds
    ]
});

// ==========================================
// COMMAND DATA
// ==========================================

const commands = [
    // Profile
    profile.data.toJSON(),

    // Marks
    marks.data.toJSON(),

    // Purge
    purge.data.toJSON(),

    // Warnings
    ...warn.data.map(command => command.toJSON()),

    // Ban / Unban
    ...ban.data.map(command => command.toJSON()),

    // Kick
    kick.data.toJSON(),

    // Timeout / Untimeout
    ...timeout.data.map(command => command.toJSON()),

    // Lock / Unlock
    ...lock.data.map(command => command.toJSON()),

    // History
    history.data.toJSON(),

    // Modlogs
    modlogs.data.toJSON(),

    // Cases
    cases.data.toJSON(),

    // Staff History
    staffhistory.data.toJSON(),

    // Notes
    notes.data.toJSON()
];

// ==========================================
// REST
// ==========================================

const rest = new REST({
    version: '10'
}).setToken(TOKEN);

// ==========================================
// READY
// ==========================================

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
            `Commands registered: ${commands.length}`
        );

    } catch (error) {
        console.error(
            'Command registration error:',
            error
        );
    }
});

// ==========================================
// INTERACTIONS
// ==========================================

client.on(
    'interactionCreate',
    async interaction => {

        try {

            // ==========================================
            // AUTOCOMPLETE
            // ==========================================

            if (interaction.isAutocomplete()) {

                if (
                    warn.autocomplete &&
                    (
                        interaction.commandName === 'warn' ||
                        interaction.commandName === 'unwarn' ||
                        interaction.commandName === 'viewwarns'
                    )
                ) {
                    await warn.autocomplete(
                        interaction
                    );
                }

                return;
            }

            // ==========================================
            // ONLY HANDLE SLASH COMMANDS
            // ==========================================

            if (!interaction.isChatInputCommand()) {
                return;
            }

            const commandName =
                interaction.commandName;

            // ==========================================
            // RANK PERMISSION CHECK
            // ==========================================

            if (COMMAND_RANKS[commandName]) {

                if (!interaction.guild) {
                    return interaction.reply({
                        content:
                            '❌ This command can only be used in a server.',
                        flags: MessageFlags.Ephemeral
                    });
                }

                const member =
                    await interaction.guild.members.fetch(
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
                        flags: MessageFlags.Ephemeral
                    });
                }
            }

            // ==========================================
            // PROFILE
            // ==========================================

            if (commandName === 'profile') {
                await profile.execute(interaction);
                return;
            }

            // ==========================================
            // MARKS
            // ==========================================

            if (commandName === 'marks') {
                await marks.execute(interaction);
                return;
            }

            // ==========================================
            // PURGE
            // ==========================================

            if (commandName === 'purge') {
                await purge.execute(interaction);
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
                await warn.execute(interaction);
                return;
            }

            // ==========================================
            // BAN / UNBAN
            // ==========================================

            if (
                commandName === 'ban' ||
                commandName === 'unban'
            ) {
                await ban.execute(interaction);
                return;
            }

            // ==========================================
            // KICK
            // ==========================================

            if (commandName === 'kick') {
                await kick.execute(interaction);
                return;
            }

            // ==========================================
            // TIMEOUT / UNTIMEOUT
            // ==========================================

            if (
                commandName === 'timeout' ||
                commandName === 'untimeout'
            ) {
                await timeout.execute(interaction);
                return;
            }

            // ==========================================
            // LOCK / UNLOCK
            // ==========================================

            if (
                commandName === 'lock' ||
                commandName === 'unlock'
            ) {
                await lock.execute(interaction);
                return;
            }

            // ==========================================
            // HISTORY
            // ==========================================

            if (commandName === 'history') {
                await history.execute(interaction);
                return;
            }

            // ==========================================
            // MODLOGS
            // ==========================================

            if (commandName === 'modlogs') {
                await modlogs.execute(interaction);
                return;
            }

            // ==========================================
            // CASES
            // ==========================================

            if (commandName === 'cases') {
                await cases.execute(interaction);
                return;
            }

            // ==========================================
            // STAFF HISTORY
            // ==========================================

            if (commandName === 'staffhistory') {
                await staffhistory.execute(interaction);
                return;
            }

            // ==========================================
            // NOTES
            // ==========================================

            if (
                commandName === 'notes' ||
                commandName === 'addnote' ||
                commandName === 'removenote'
            ) {
                await notes.execute(interaction);
                return;
            }

            // ==========================================
            // UNKNOWN COMMAND
            // ==========================================

            console.warn(
                `Unknown command received: ${commandName}`
            );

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
                            '❌ There was an error while executing this command.',
                        flags: MessageFlags.Ephemeral
                    });

                } else {
                    await interaction.reply({
                        content:
                            '❌ There was an error while executing this command.',
                        flags: MessageFlags.Ephemeral
                    });
                }

            } catch (replyError) {
                console.error(
                    'Error sending error response:',
                    replyError
                );
            }
        }
    }
);

// ==========================================
// LOGIN
// ==========================================

client.login(TOKEN)
    .then(() => {
        console.log('Login successful.');
    })
    .catch(error => {
        console.error(
            'Login error:',
            error
        );
    });