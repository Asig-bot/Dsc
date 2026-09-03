const {
    Client,
    GatewayIntentBits,
    REST,
    Routes,
    MessageFlags,
    AuditLogEvent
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
} = require('./actionlogs.js');

const TOKEN = process.env.TOKEN;
const CLIENT_ID = '1544390003323314206';
const GUILD_ID = '1534633414227919090';

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildModeration
    ]
});

const commands = [
    profile.data.toJSON(),

    marks.data.toJSON(),

    purge.data.toJSON(),

    ...warn.data.map(command =>
        command.toJSON()
    ),

    ...ban.data.map(command =>
        command.toJSON()
    ),

    kick.data.toJSON(),

    ...timeout.data.map(command =>
        command.toJSON()
    ),

    ...lock.data.map(command =>
        command.toJSON()
    ),

    history.data.toJSON(),

    modlogs.data.toJSON(),

    cases.data.toJSON(),

    staffhistory.data.toJSON(),

    ...notes.data.map(command =>
        command.toJSON()
    )
];

const rest = new REST({
    version: '10'
}).setToken(TOKEN);

const recentAuditLogs = new Set();

async function getAuditExecutor(
    guild,
    type,
    targetId = null
) {
    try {
        const logs =
            await guild.fetchAuditLogs({
                type,
                limit: 10
            });

        const entry =
            logs.entries.find(entry => {

                if (
                    Date.now() -
                    entry.createdTimestamp >
                    10000
                ) {
                    return false;
                }

                if (
                    targetId &&
                    entry.targetId !== targetId
                ) {
                    return false;
                }

                return true;
            });

        if (!entry) {
            return null;
        }

        const unique =
            `${type}:${entry.id}`;

        if (recentAuditLogs.has(unique)) {
            return null;
        }

        recentAuditLogs.add(unique);

        setTimeout(() => {
            recentAuditLogs.delete(unique);
        }, 15000);

        return entry.executor || null;

    } catch (error) {
        return null;
    }
}

async function logServerAction({
    guild,
    action,
    auditType,
    targetId = null,
    targetName = null,
    userId = null,
    username = null,
    channel = null,
    reason = 'No reason provided',
    details = null
}) {
    const executor =
        auditType !== null
            ? await getAuditExecutor(
                guild,
                auditType,
                targetId
            )
            : null;

    await sendServerAuditLog({
        client,
        action,
        userId,
        username,
        executorId:
            executor?.id || null,
        executorUsername:
            executor?.username || null,
        channel,
        targetId,
        targetName,
        reason,
        details
    });
}

client.once(
    'clientReady',
    async () => {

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
    }
);

// ==========================================
// MESSAGE DELETE
// ==========================================

client.on(
    'messageDelete',
    async message => {

        try {

            if (!message.guild) {
                return;
            }

            if (
                message.author?.bot
            ) {
                return;
            }

            const executor =
                await getAuditExecutor(
                    message.guild,
                    AuditLogEvent.MessageDelete,
                    message.author?.id || null
                );

            await sendServerAuditLog({
                client,
                action:
                    'Message Deleted',
                userId:
                    message.author?.id || null,
                username:
                    message.author?.username || null,
                executorId:
                    executor?.id || null,
                executorUsername:
                    executor?.username || null,
                channel:
                    message.channel,
                targetId:
                    message.id,
                targetName:
                    `Message ${message.id}`,
                reason:
                    'Message deleted',
                details:
                    message.content
                        ? `**Content:**\n${message.content.slice(0, 900)}`
                        : '**Content:** Unknown or unavailable'
            });

        } catch (error) {

            console.error(
                'Message delete audit error:',
                error
            );
        }
    }
);

// ==========================================
// MESSAGE UPDATE
// ==========================================

client.on(
    'messageUpdate',
    async (oldMessage, newMessage) => {

        try {

            if (!newMessage.guild) {
                return;
            }

            if (
                newMessage.author?.bot
            ) {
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
                action:
                    'Message Edited',
                userId:
                    newMessage.author?.id || null,
                username:
                    newMessage.author?.username || null,
                channel:
                    newMessage.channel,
                targetId:
                    newMessage.id,
                targetName:
                    `Message ${newMessage.id}`,
                reason:
                    'Message edited',
                details:
                    `**Before:**\n${String(
                        oldMessage.content ||
                        'Unknown'
                    ).slice(0, 450)}\n\n` +
                    `**After:**\n${String(
                        newMessage.content ||
                        'Unknown'
                    ).slice(0, 450)}`
            });

        } catch (error) {

            console.error(
                'Message update audit error:',
                error
            );
        }
    }
);

// ==========================================
// CHANNEL CREATE
// ==========================================

client.on(
    'channelCreate',
    async channel => {

        if (!channel.guild) {
            return;
        }

        await logServerAction({
            guild:
                channel.guild,
            action:
                'Channel Created',
            auditType:
                AuditLogEvent.ChannelCreate,
            targetId:
                channel.id,
            targetName:
                channel.name,
            channel,
            reason:
                'Channel created',
            details:
                `**Type:** ${channel.type}`
        });
    }
);

// ==========================================
// CHANNEL DELETE
// ==========================================

client.on(
    'channelDelete',
    async channel => {

        if (!channel.guild) {
            return;
        }

        await logServerAction({
            guild:
                channel.guild,
            action:
                'Channel Deleted',
            auditType:
                AuditLogEvent.ChannelDelete,
            targetId:
                channel.id,
            targetName:
                channel.name,
            channel,
            reason:
                'Channel deleted',
            details:
                `**Channel ID:** ${channel.id}`
        });
    }
);

// ==========================================
// CHANNEL UPDATE
// ==========================================

client.on(
    'channelUpdate',
    async (oldChannel, newChannel) => {

        if (!newChannel.guild) {
            return;
        }

        await logServerAction({
            guild:
                newChannel.guild,
            action:
                'Channel Updated',
            auditType:
                AuditLogEvent.ChannelUpdate,
            targetId:
                newChannel.id,
            targetName:
                newChannel.name,
            channel:
                newChannel,
            reason:
                'Channel updated',
            details:
                `**Previous Name:** ${oldChannel.name}\n` +
                `**New Name:** ${newChannel.name}`
        });
    }
);

// ==========================================
// ROLE CREATE
// ==========================================

client.on(
    'roleCreate',
    async role => {

        await logServerAction({
            guild:
                role.guild,
            action:
                'Role Created',
            auditType:
                AuditLogEvent.RoleCreate,
            targetId:
                role.id,
            targetName:
                role.name,
            reason:
                'Role created',
            details:
                `**Role ID:** ${role.id}`
        });
    }
);

// ==========================================
// ROLE DELETE
// ==========================================

client.on(
    'roleDelete',
    async role => {

        await logServerAction({
            guild:
                role.guild,
            action:
                'Role Deleted',
            auditType:
                AuditLogEvent.RoleDelete,
            targetId:
                role.id,
            targetName:
                role.name,
            reason:
                'Role deleted',
            details:
                `**Role ID:** ${role.id}`
        });
    }
);

// ==========================================
// ROLE UPDATE
// ==========================================

client.on(
    'roleUpdate',
    async (oldRole, newRole) => {

        await logServerAction({
            guild:
                newRole.guild,
            action:
                'Role Updated',
            auditType:
                AuditLogEvent.RoleUpdate,
            targetId:
                newRole.id,
            targetName:
                newRole.name,
            reason:
                'Role updated',
            details:
                `**Previous Name:** ${oldRole.name}\n` +
                `**New Name:** ${newRole.name}`
        });
    }
);

// ==========================================
// MEMBER JOIN
// ==========================================

client.on(
    'guildMemberAdd',
    async member => {

        await sendServerAuditLog({
            client,
            action:
                'Member Joined',
            userId:
                member.user.id,
            username:
                member.user.username,
            targetId:
                member.user.id,
            targetName:
                member.user.username,
            reason:
                'Member joined the server'
        });
    }
);

// ==========================================
// MEMBER LEAVE
// ==========================================

client.on(
    'guildMemberRemove',
    async member => {

        await sendServerAuditLog({
            client,
            action:
                'Member Left',
            userId:
                member.user?.id || member.id,
            username:
                member.user?.username || 'Unknown',
            targetId:
                member.user?.id || member.id,
            targetName:
                member.user?.username || 'Unknown',
            reason:
                'Member left or was removed from the server'
        });
    }
);

// ==========================================
// MEMBER UPDATE
// ==========================================

client.on(
    'guildMemberUpdate',
    async (oldMember, newMember) => {

        const oldRoles =
            oldMember.roles.cache;

        const newRoles =
            newMember.roles.cache;

        const addedRoles =
            newRoles.filter(
                role =>
                    !oldRoles.has(role.id)
            );

        const removedRoles =
            oldRoles.filter(
                role =>
                    !newRoles.has(role.id)
            );

        if (
            !addedRoles.size &&
            !removedRoles.size &&
            oldMember.nickname ===
                newMember.nickname
        ) {
            return;
        }

        const details = [];

        if (addedRoles.size) {
            details.push(
                `**Roles Added:** ${addedRoles
                    .map(role => role.name)
                    .join(', ')}`
            );
        }

        if (removedRoles.size) {
            details.push(
                `**Roles Removed:** ${removedRoles
                    .map(role => role.name)
                    .join(', ')}`
            );
        }

        if (
            oldMember.nickname !==
            newMember.nickname
        ) {
            details.push(
                `**Previous Nickname:** ${oldMember.nickname || 'None'}`
            );

            details.push(
                `**New Nickname:** ${newMember.nickname || 'None'}`
            );
        }

        await logServerAction({
            guild:
                newMember.guild,
            action:
                'Member Updated',
            auditType:
                AuditLogEvent.MemberRoleUpdate,
            targetId:
                newMember.id,
            targetName:
                newMember.user.username,
            userId:
                newMember.id,
            username:
                newMember.user.username,
            reason:
                'Member updated',
            details:
                details.join('\n')
        });
    }
);

// ==========================================
// MEMBER BAN
// ==========================================

client.on(
    'guildBanAdd',
    async banEntry => {

        const user =
            banEntry.user;

        await logServerAction({
            guild:
                banEntry.guild,
            action:
                'Member Banned',
            auditType:
                AuditLogEvent.MemberBanAdd,
            targetId:
                user.id,
            targetName:
                user.username,
            userId:
                user.id,
            username:
                user.username,
            reason:
                'Member banned'
        });
    }
);

// ==========================================
// MEMBER UNBAN
// ==========================================

client.on(
    'guildBanRemove',
    async banEntry => {

        const user =
            banEntry.user;

        await logServerAction({
            guild:
                banEntry.guild,
            action:
                'Member Unbanned',
            auditType:
                AuditLogEvent.MemberBanRemove,
            targetId:
                user.id,
            targetName:
                user.username,
            userId:
                user.id,
            username:
                user.username,
            reason:
                'Member unbanned'
        });
    }
);

// ==========================================
// INTERACTIONS
// ==========================================

client.on(
    'interactionCreate',
    async interaction => {

        try {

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

            if (
                !interaction.isChatInputCommand()
            ) {
                return;
            }

            const commandName =
                interaction.commandName;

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

            if (
                commandName ===
                'profile'
            ) {
                await profile.execute(
                    interaction
                );
                return;
            }

            if (
                commandName ===
                'marks'
            ) {
                await marks.execute(
                    interaction
                );
                return;
            }

            if (
                commandName ===
                'purge'
            ) {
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

            if (
                commandName ===
                'kick'
            ) {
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

            if (
                commandName ===
                'history'
            ) {
                await history.execute(
                    interaction
                );
                return;
            }

            if (
                commandName ===
                'modlogs'
            ) {
                await modlogs.execute(
                    interaction
                );
                return;
            }

            if (
                commandName ===
                'cases'
            ) {
                await cases.execute(
                    interaction
                );
                return;
            }

            if (
                commandName ===
                'staffhistory'
            ) {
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