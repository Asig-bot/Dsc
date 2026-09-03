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

const actionlogs = require('./actionlogs.js');

const {
    COMMAND_RANKS,
    hasCommandPermission
} = require('./permissions.js');

const TOKEN = process.env.TOKEN;
const CLIENT_ID = '1544390003323314206';
const GUILD_ID = '1534633414227919090';

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

const commands = [
    profile.data.toJSON(),

    marks.data.toJSON(),

    purge.data.toJSON(),

    ...warn.data.map(command => command.toJSON()),

    ...ban.data.map(command => command.toJSON()),

    kick.data.toJSON(),

    ...timeout.data.map(command => command.toJSON()),

    ...lock.data.map(command => command.toJSON()),

    history.data.toJSON(),

    modlogs.data.toJSON(),

    cases.data.toJSON(),

    staffhistory.data.toJSON(),

    notes.data.toJSON()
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
            `Commands registered: ${commands.length}`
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

            if (interaction.isAutocomplete()) {

                if (warn.autocomplete) {
                    await warn.autocomplete(
                        interaction
                    );
                }

                return;
            }

            if (!interaction.isChatInputCommand()) {
                return;
            }

            const commandName =
                interaction.commandName;

            if (COMMAND_RANKS[commandName]) {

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
                        flags:
                            MessageFlags.Ephemeral
                    });

                }
            }

            if (commandName === 'profile') {

                await profile.execute(
                    interaction
                );

                return;
            }

            if (commandName === 'marks') {

                await marks.execute(
                    interaction
                );

                return;
            }

            if (commandName === 'purge') {

                await purge.execute(
                    interaction
                );

                return;
            }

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

            if (
                commandName === 'ban' ||
                commandName === 'unban'
            ) {

                await ban.execute(
                    interaction
                );

                return;
            }

            if (commandName === 'kick') {

                await kick.execute(
                    interaction
                );

                return;
            }

            if (
                commandName === 'timeout' ||
                commandName === 'untimeout'
            ) {

                await timeout.execute(
                    interaction
                );

                return;
            }

            if (
                commandName === 'lock' ||
                commandName === 'unlock'
            ) {

                await lock.execute(
                    interaction
                );

                return;
            }

            if (commandName === 'history') {

                await history.execute(
                    interaction
                );

                return;
            }

            if (commandName === 'modlogs') {

                await modlogs.execute(
                    interaction
                );

                return;
            }

            if (commandName === 'cases') {

                await cases.execute(
                    interaction
                );

                return;
            }

            if (commandName === 'staffhistory') {

                await staffhistory.execute(
                    interaction
                );

                return;
            }

            if (
                commandName === 'notes' ||
                commandName === 'addnote' ||
                commandName === 'removenote'
            ) {

                await notes.execute(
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
                            '❌ There was an error while executing this command.',
                        flags:
                            MessageFlags.Ephemeral
                    });

                } else {

                    await interaction.reply({
                        content:
                            '❌ There was an error while executing this command.',
                        flags:
                            MessageFlags.Ephemeral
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