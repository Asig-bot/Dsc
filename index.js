const {
    Client,
    GatewayIntentBits,
    REST,
    Routes,
    MessageFlags,
    AuditLogEvent,
    PermissionsBitField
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

const {
    sendServerAuditLog
} = require('./action.js');

const TOKEN = process.env.TOKEN;
const CLIENT_ID = '1544390003323314206';
const GUILD_ID = '1534633414227919090';

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// ==========================================
// COMMAND DATA
// ==========================================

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

    // Notes is a single command object
    notes.data.toJSON()
];

const rest = new REST({
    version: '10'
}).setToken(TOKEN);

// ==========================================
// BOT READY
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
// GET AUDIT EXECUTOR
// ==========================================

async function getAuditExecutor(
    guild,
    auditType,
    targetId = null
) {
    try {
        const logs =
            await guild.fetchAuditLogs({
                type: auditType,
                limit: 5
            });

        const entry =
            logs.entries.find(entry => {

                if (targetId) {
                    return (
                        entry.target?.id === targetId
                    );
                }

                return true;
            });

        if (!entry) {
            return null;
        }

        // Ignore very old audit entries
        if (
            Date.now() - entry.createdTimestamp >
            10000
        ) {
            return null;
        }

        return entry.executor || null;

    } catch (error) {
        console.error(
            'Audit lookup error:',
            error
        );

        return null;
    }
}

// ==========================================
// MESSAGE DELETED
// ==========================================

client.on(
    'messageDelete',
    async message => {

        if (!message.guild) {
            return;
        }

        const executor =
            await getAuditExecutor(
                message.guild,
                AuditLogEvent.MessageDelete,
                message.author?.id
            );

        await sendServerAuditLog({
            client,
            action: 'Message Deleted',

            userId:
                message.author?.id || null,

            username:
                message.author?.username || null,

            executorId:
                executor?.id || null,

            executorUsername:
                executor?.username || null,

            channel:
                message.channel || null,

            details:
                `Message ID: \`${message.id}\`\n` +
                `Content: ${
                    message.content
                        ? message.content.slice(0, 900)
                        : 'No content available'
                }`
        });
    }
);

// ==========================================
// MESSAGE EDITED
// ==========================================

client.on(
    'messageUpdate',
    async (oldMessage, newMessage) => {

        if (!newMessage.guild) {
            return;
        }

        if (
            oldMessage.content ===
            newMessage.content
        ) {
            return;
        }

        await sendServerAuditLog({
            client,
            action: 'Message Edited',

            userId:
                newMessage.author?.id || null,

            username:
                newMessage.author?.username || null,

            channel:
                newMessage.channel || null,

            details:
                `Message ID: \`${newMessage.id}\`\n` +
                `Before: ${
                    oldMessage.content
                        ? oldMessage.content.slice(0, 700)
                        : 'Unavailable'
                }\n` +
                `After: ${
                    newMessage.content
                        ? newMessage.content.slice(0, 700)
                        : 'Unavailable'
                }`
        });
    }
);

// ==========================================
// MEMBER BANNED
// ==========================================

client.on(
    'guildBanAdd',
    async banEntry => {

        const executor =
            await getAuditExecutor(
                banEntry.guild,
                AuditLogEvent.MemberBanAdd,
                banEntry.user.id
            );

        await sendServerAuditLog({
            client,
            action: 'Member Banned',

            userId:
                banEntry.user.id,

            username:
                banEntry.user.username,

            executorId:
                executor?.id || null,

            executorUsername:
                executor?.username || null,

            details:
                `User ID: \`${banEntry.user.id}\``
        });
    }
);

// ==========================================
// MEMBER UNBANNED
// ==========================================

client.on(
    'guildBanRemove',
    async banEntry => {

        const executor =
            await getAuditExecutor(
                banEntry.guild,
                AuditLogEvent.MemberBanRemove,
                banEntry.user.id
            );

        await sendServerAuditLog({
            client,
            action: 'Member Unbanned',

            userId:
                banEntry.user.id,

            username:
                banEntry.user.username,

            executorId:
                executor?.id || null,

            executorUsername:
                executor?.username || null
        });
    }
);

// ==========================================
// MEMBER KICKED
// ==========================================

client.on(
    'guildMemberRemove',
    async member => {

        const executor =
            await getAuditExecutor(
                member.guild,
                AuditLogEvent.MemberKick,
                member.id
            );

        if (!executor) {
            return;
        }

        await sendServerAuditLog({
            client,
            action: 'Member Kicked',

            userId:
                member.id,

            username:
                member.user?.username || null,

            executorId:
                executor.id,

            executorUsername:
                executor.username
        });
    }
);

// ==========================================
// MEMBER TIMEOUT / TIMEOUT REMOVED
// ==========================================

client.on(
    'guildMemberUpdate',
    async (oldMember, newMember) => {

        const oldTimeout =
            oldMember.communicationDisabledUntilTimestamp;

        const newTimeout =
            newMember.communicationDisabledUntilTimestamp;

        // No timeout change
        if (oldTimeout === newTimeout) {
            return;
        }

        const isTimeout =
            newTimeout &&
            newTimeout > Date.now();

        const action =
            isTimeout
                ? 'Member Timed Out'
                : 'Timeout Removed';

        const executor =
            await getAuditExecutor(
                newMember.guild,
                AuditLogEvent.MemberUpdate,
                newMember.id
            );

        await sendServerAuditLog({
            client,
            action,

            userId:
                newMember.id,

            username:
                newMember.user.username,

            executorId:
                executor?.id || null,

            executorUsername:
                executor?.username || null,

            details:
                isTimeout
                    ? `Timeout until: <t:${Math.floor(newTimeout / 1000)}:F>`
                    : 'Member timeout was removed.'
        });
    }
);

// ==========================================
// CHANNEL CREATED
// ==========================================

client.on(
    'channelCreate',
    async channel => {

        if (!channel.guild) {
            return;
        }

        const executor =
            await getAuditExecutor(
                channel.guild,
                AuditLogEvent.ChannelCreate,
                channel.id
            );

        await sendServerAuditLog({
            client,
            action: 'Channel Created',

            executorId:
                executor?.id || null,

            executorUsername:
                executor?.username || null,

            channel,

            targetId:
                channel.id,

            targetName:
                channel.name,

            details:
                `Type: \`${channel.type}\``
        });
    }
);

// ==========================================
// CHANNEL DELETED
// ==========================================

client.on(
    'channelDelete',
    async channel => {

        if (!channel.guild) {
            return;
        }

        const executor =
            await getAuditExecutor(
                channel.guild,
                AuditLogEvent.ChannelDelete,
                channel.id
            );

        await sendServerAuditLog({
            client,
            action: 'Channel Deleted',

            executorId:
                executor?.id || null,

            executorUsername:
                executor?.username || null,

            targetId:
                channel.id,

            targetName:
                channel.name,

            details:
                `Channel ID: \`${channel.id}\``
        });
    }
);

// ==========================================
// CHANNEL UPDATED
// ==========================================

client.on(
    'channelUpdate',
    async (oldChannel, newChannel) => {

        if (!newChannel.guild) {
            return;
        }

        const changes = [];

        if (
            oldChannel.name !==
            newChannel.name
        ) {
            changes.push(
                `Name: \`${oldChannel.name}\` → \`${newChannel.name}\``
            );
        }

        if (
            oldChannel.parentId !==
            newChannel.parentId
        ) {
            changes.push(
                `Category: \`${oldChannel.parentId || 'None'}\` → \`${newChannel.parentId || 'None'}\``
            );
        }

        if (
            oldChannel.topic !==
            newChannel.topic
        ) {
            changes.push(
                'Topic changed'
            );
        }

        if (
            oldChannel.rateLimitPerUser !==
            newChannel.rateLimitPerUser
        ) {
            changes.push(
                `Slowmode: \`${oldChannel.rateLimitPerUser || 0}s\` → \`${newChannel.rateLimitPerUser || 0}s\``
            );
        }

        if (!changes.length) {
            return;
        }

        const executor =
            await getAuditExecutor(
                newChannel.guild,
                AuditLogEvent.ChannelUpdate,
                newChannel.id
            );

        await sendServerAuditLog({
            client,
            action: 'Channel Updated',

            executorId:
                executor?.id || null,

            executorUsername:
                executor?.username || null,

            channel:
                newChannel,

            targetId:
                newChannel.id,

            targetName:
                newChannel.name,

            details:
                changes.join('\n')
        });
    }
);

// ==========================================
// ROLE CREATED
// ==========================================

client.on(
    'roleCreate',
    async role => {

        const executor =
            await getAuditExecutor(
                role.guild,
                AuditLogEvent.RoleCreate,
                role.id
            );

        await sendServerAuditLog({
            client,
            action: 'Role Created',

            executorId:
                executor?.id || null,

            executorUsername:
                executor?.username || null,

            targetId:
                role.id,

            targetName:
                role.name,

            details:
                `Role ID: \`${role.id}\``
        });
    }
);

// ==========================================
// ROLE DELETED
// ==========================================

client.on(
    'roleDelete',
    async role => {

        const executor =
            await getAuditExecutor(
                role.guild,
                AuditLogEvent.RoleDelete,
                role.id
            );

        await sendServerAuditLog({
            client,
            action: 'Role Deleted',

            executorId:
                executor?.id || null,

            executorUsername:
                executor?.username || null,

            targetId:
                role.id,

            targetName:
                role.name,

            details:
                `Role ID: \`${role.id}\``
        });
    }
);

// ==========================================
// ROLE UPDATED
// ==========================================

client.on(
    'roleUpdate',
    async (oldRole, newRole) => {

        const changes = [];

        if (
            oldRole.name !==
            newRole.name
        ) {
            changes.push(
                `Name: \`${oldRole.name}\` → \`${newRole.name}\``
            );
        }

        if (
            oldRole.color !==
            newRole.color
        ) {
            changes.push(
                `Color: \`${oldRole.hexColor}\` → \`${newRole.hexColor}\``
            );
        }

        if (
            oldRole.hoist !==
            newRole.hoist
        ) {
            changes.push(
                `Hoisted: \`${oldRole.hoist}\` → \`${newRole.hoist}\``
            );
        }

        if (
            oldRole.mentionable !==
            newRole.mentionable
        ) {
            changes.push(
                `Mentionable: \`${oldRole.mentionable}\` → \`${newRole.mentionable}\``
            );
        }

        if (
            oldRole.permissions.bitfield !==
            newRole.permissions.bitfield
        ) {
            changes.push(
                'Permissions changed'
            );
        }

        if (!changes.length) {
            return;
        }

        const executor =
            await getAuditExecutor(
                newRole.guild,
                AuditLogEvent.RoleUpdate,
                newRole.id
            );

        await sendServerAuditLog({
            client,
            action: 'Role Updated',

            executorId:
                executor?.id || null,

            executorUsername:
                executor?.username || null,

            targetId:
                newRole.id,

            targetName:
                newRole.name,

            details:
                changes.join('\n')
        });
    }
);

// ==========================================
// MEMBER JOINED
// ==========================================

client.on(
    'guildMemberAdd',
    async member => {

        await sendServerAuditLog({
            client,
            action: 'Member Joined',

            userId:
                member.id,

            username:
                member.user.username
        });
    }
);

// ==========================================
// MEMBER LEFT
// ==========================================

client.on(
    'guildMemberRemove',
    async member => {

        const executor =
            await getAuditExecutor(
                member.guild,
                AuditLogEvent.MemberKick,
                member.id
            );

        // If there is an executor, the kick event above
        // handles it. Otherwise this is a normal leave.
        if (executor) {
            return;
        }

        await sendServerAuditLog({
            client,
            action: 'Member Left',

            userId:
                member.id,

            username:
                member.user?.username || null
        });
    }
);

// ==========================================
// MEMBER ROLE ADDED / REMOVED
// ==========================================

client.on(
    'guildMemberUpdate',
    async (oldMember, newMember) => {

        const oldRoles =
            new Set(oldMember.roles.cache.keys());

        const newRoles =
            new Set(newMember.roles.cache.keys());

        const added = [
            ...newRoles
        ].filter(
            id => !oldRoles.has(id)
        );

        const removed = [
            ...oldRoles
        ].filter(
            id => !newRoles.has(id)
        );

        if (
            !added.length &&
            !removed.length
        ) {
            return;
        }

        const executor =
            await getAuditExecutor(
                newMember.guild,
                AuditLogEvent.MemberRoleUpdate,
                newMember.id
            );

        for (const roleId of added) {

            const role =
                newMember.guild.roles.cache.get(
                    roleId
                );

            await sendServerAuditLog({
                client,
                action: 'Role Added',

                userId:
                    newMember.id,

                username:
                    newMember.user.username,

                executorId:
                    executor?.id || null,

                executorUsername:
                    executor?.username || null,

                targetId:
                    roleId,

                targetName:
                    role?.name || 'Unknown Role',

                details:
                    `Role \`${role?.name || 'Unknown'}\` added to member.`
            });
        }

        for (const roleId of removed) {

            const role =
                oldMember.guild.roles.cache.get(
                    roleId
                );

            await sendServerAuditLog({
                client,
                action: 'Role Removed',

                userId:
                    newMember.id,

                username:
                    newMember.user.username,

                executorId:
                    executor?.id || null,

                executorUsername:
                    executor?.username || null,

                targetId:
                    roleId,

                targetName:
                    role?.name || 'Unknown Role',

                details:
                    `Role \`${role?.name || 'Unknown'}\` removed from member.`
            });
        }
    }
);

// ==========================================
// INTERACTIONS
// ==========================================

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

            // ==========================================
            // PERMISSIONS
            // ==========================================

            if (
                COMMAND_RANKS[commandName]
            ) {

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

            // ==========================================
            // COMMANDS
            // ==========================================

            if (commandName === 'profile') {
                await profile.execute(interaction);
                return;
            }

            if (commandName === 'marks') {
                await marks.execute(interaction);
                return;
            }

            if (commandName === 'purge') {
                await purge.execute(interaction);
                return;
            }

            if (
                commandName === 'warn' ||
                commandName === 'unwarn' ||
                commandName === 'viewwarns'
            ) {
                await warn.execute(interaction);
                return;
            }

            if (
                commandName === 'ban' ||
                commandName === 'unban'
            ) {
                await ban.execute(interaction);
                return;
            }

            if (commandName === 'kick') {
                await kick.execute(interaction);
                return;
            }

            if (
                commandName === 'timeout' ||
                commandName === 'untimeout'
            ) {
                await timeout.execute(interaction);
                return;
            }

            if (
                commandName === 'lock' ||
                commandName === 'unlock'
            ) {
                await lock.execute(interaction);
                return;
            }

            if (commandName === 'history') {
                await history.execute(interaction);
                return;
            }

            if (commandName === 'modlogs') {
                await modlogs.execute(interaction);
                return;
            }

            if (commandName === 'cases') {
                await cases.execute(interaction);
                return;
            }

            if (commandName === 'staffhistory') {
                await staffhistory.execute(interaction);
                return;
            }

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

// ==========================================
// LOGIN
// ==========================================

client.login(TOKEN)
    .catch(error => {

        console.error(
            'Login error:',
            error
        );

    });