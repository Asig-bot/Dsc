const {
    Client,
    GatewayIntentBits,
    REST,
    Routes
} = require('discord.js');

const profile = require('./profile.js');
const marks = require('./mark.js');
const warn = require('./warn.js');

const {
    COMMAND_RANKS,
    hasCommandPermission,
    getAllowedRoleNames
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

        const registeredCommands =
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

        // ==========================================
        // SET COMMAND ROLE PERMISSIONS
        // ==========================================

        const guild =
            await client.guilds.fetch(
                GUILD_ID
            );

        await guild.roles.fetch();

        for (
            const command of registeredCommands
        ) {
            const commandName =
                command.name;

            const allowedRoleNames =
                getAllowedRoleNames(
                    commandName
                );

            // Unrestricted command
            if (
                !COMMAND_RANKS[
                    commandName
                ]
            ) {
                continue;
            }

            const permissions = [];

            for (
                const roleName
                of allowedRoleNames
            ) {
                const role =
                    guild.roles.cache.find(
                        r =>
                            r.name ===
                            roleName
                    );

                if (!role) {
                    console.warn(
                        `Role "${roleName}" not found.`
                    );

                    continue;
                }

                permissions.push({
                    id: role.id,
                    type: 1,
                    permission: true
                });
            }

            if (
                permissions.length === 0
            ) {
                console.warn(
                    `No valid roles found for /${commandName}.`
                );

                continue;
            }

            await rest.put(
                Routes.applicationCommandPermissions(
                    CLIENT_ID,
                    GUILD_ID,
                    command.id
                ),
                {
                    body: {
                        permissions
                    }
                }
            );

            console.log(
                `Permissions configured for /${commandName}`
            );
        }

        console.log(
            'Command permissions configured.'
        );

    } catch (error) {
        console.error(
            'Startup/registration error:',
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

            if (
                interaction.isAutocomplete()
            ) {
                if (warn.autocomplete) {
                    await warn.autocomplete(
                        interaction
                    );
                }

                return;
            }

            // ==========================================
            // COMPONENTS
            // ==========================================

            if (
                interaction.isStringSelectMenu()
            ) {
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

            // ==========================================
            // SERVER-SIDE PERMISSION CHECK
            // ==========================================

            if (
                COMMAND_RANKS[
                    interaction.commandName
                ]
            ) {
                const member =
                    await interaction.guild
                        .members.fetch(
                            interaction.user.id
                        );

                if (
                    !hasCommandPermission(
                        member,
                        interaction.commandName
                    )
                ) {
                    return interaction.reply({
                        content:
                            'You do not have the required rank to use this command.',
                        ephemeral: true
                    });
                }
            }

            // ==========================================
            // COMMANDS
            // ==========================================

            if (
                interaction.commandName ===
                'profile'
            ) {
                await profile.execute(
                    interaction
                );

                return;
            }

            if (
                interaction.commandName ===
                'marks'
            ) {
                await marks.execute(
                    interaction
                );

                return;
            }

            if (
                interaction.commandName ===
                    'warn' ||
                interaction.commandName ===
                    'unwarn' ||
                interaction.commandName ===
                    'viewwarns'
            ) {
                await warn.execute(
                    interaction
                );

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