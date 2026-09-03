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
// COMMAND DATA HELPER
// ==========================================

function commandJSON(data) {
    if (Array.isArray(data)) {
        return data.map(command => command.toJSON());
    }

    if (data && typeof data.toJSON === 'function') {
        return data.toJSON();
    }

    throw new TypeError(
        'Invalid command data: expected SlashCommandBuilder or array of SlashCommandBuilders.'
    );
}

// ==========================================
// COMMAND DATA
// ==========================================

const commands = [
    // Profile
    commandJSON(profile.data),

    // Marks
    commandJSON(marks.data),

    // Purge
    commandJSON(purge.data),

    // Warnings
    ...commandJSON(warn.data),

    // Ban / Unban
    ...commandJSON(ban.data),

    // Kick
    commandJSON(kick.data),

    // Timeout / Untimeout
    ...commandJSON(timeout.data),

    // Lock / Unlock
    ...commandJSON(lock.data),

    // History
    commandJSON(history.data),

    // Modlogs
    commandJSON(modlogs.data),

    // Cases
    commandJSON(cases.data),

    // Staff History
    commandJSON(staffhistory.data),

    // Notes / Addnote / Removenote
    ...commandJSON(notes.data)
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
            // PERMISSION CHECK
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
            // WARNINGS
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
            // BAN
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
            // TIMEOUT
            // ==========================================

            if (
                commandName === 'timeout' ||
                commandName === 'untimeout'
            ) {
                await timeout.execute(interaction);
                return;
            }

            // ==========================================
            // LOCK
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
            // NOTES / ADDNOTE / REMOVENOTE
            // ==========================================

            if (
                commandName === 'notes' ||
                commandName === 'addnote' ||
                commandName === 'removenote'
            ) {
                await notes.execute(interaction);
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

            } catch {}
        }
    }
);

// ==========================================
// LOGIN
// ==========================================

client.login(TOKEN)
    .then(() => {
        console.log(
            'Login successful.'
        );
    })
    .catch(error => {
        console.error(
            'Login error:',
            error
        );
    });