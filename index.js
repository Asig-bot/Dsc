const {
    Client,
    GatewayIntentBits,
    REST,
    Routes,
    MessageFlags,
    AuditLogEvent,
    EmbedBuilder,
    PermissionsBitField,
    SlashCommandBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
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
    sendServerAuditLog
} = require('./actionlogs.js');

const {
    COMMAND_RANKS,
    hasCommandPermission
} = require('./permissions.js');

const TOKEN = process.env.TOKEN;
const CLIENT_ID = '1544390003323314206';
const GUILD_ID = '1534633414227919090';

const INACTIVITY_CHANNEL_ID = '1545029046373453885';
const HIATUS_ROLE_NAME = '[-] Hiatus Notice';
const MAX_INACTIVITY_DAYS = 20;

if (!TOKEN) {
    console.error('TOKEN environment variable is missing.');
    process.exit(1);
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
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
// INACTIVITY COMMAND
// ==========================================

const inactivityCommand = new SlashCommandBuilder()
    .setName('inactivity')
    .setDescription('Request an inactivity notice.')
    .addIntegerOption(option =>
        option
            .setName('days')
            .setDescription('Number of inactivity days. Maximum 20.')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(20)
    )
    .addStringOption(option =>
        option
            .setName('reason')
            .setDescription('Reason for the inactivity request.')
            .setRequired(true)
            .setMaxLength(1000)
    );

// ==========================================
// COMMAND DATA
// ==========================================

const commands = [
    commandJSON(profile.data),
    commandJSON(marks.data),
    commandJSON(purge.data),

    ...commandJSON(warn.data),
    ...commandJSON(ban.data),
    commandJSON(kick.data),
    ...commandJSON(timeout.data),
    ...commandJSON(lock.data),

    commandJSON(history.data),
    commandJSON(modlogs.data),
    commandJSON(cases.data),
    commandJSON(staffhistory.data),

    ...commandJSON(notes.data),

    inactivityCommand.toJSON()
];

// ==========================================
// REST
// ==========================================

const rest = new REST({
    version: '10'
}).setToken(TOKEN);

// ==========================================
// AUDIT HELPERS
// ==========================================

async function getRecentAuditEntry(
    guild,
    type,
    targetId,
    maxAge = 10000
) {
    try {
        const logs = await guild.fetchAuditLogs({
            type,
            limit: 10
        });

        const entry = logs.entries.find(entry => {
            if (targetId && entry.target?.id !== targetId) {
                return false;
            }

            return Date.now() - entry.createdTimestamp <= maxAge;
        });

        return entry || null;
    } catch (error) {
        console.error('Audit log fetch error:', error);
        return null;
    }
}

async function auditExecutor(entry) {
    if (!entry?.executor) {
        return {
            id: null,
            username: null
        };
    }

    return {
        id: entry.executor.id,
        username:
            entry.executor.username ||
            entry.executor.tag ||
            'Unknown'
    };
}

async function sendAudit(options) {
    try {
        await sendServerAuditLog({
            client,
            ...options
        });
    } catch (error) {
        console.error('Server audit send error:', error);
    }
}

// ==========================================
// INACTIVITY REQUEST
// ==========================================

async function createInactivityRequest(interaction) {
    const days = interaction.options.getInteger('days');
    const reason = interaction.options.getString('reason');

    if (!interaction.guild) {
        return interaction.reply({
            content: 'This command can only be used in a server.',
            flags: MessageFlags.Ephemeral
        });
    }

    if (days < 1 || days > MAX_INACTIVITY_DAYS) {
        return interaction.reply({
            content:
                `The inactivity period must be between 1 and ${MAX_INACTIVITY_DAYS} days.`,
            flags: MessageFlags.Ephemeral
        });
    }

    const requestChannel =
        await interaction.guild.channels.fetch(
            INACTIVITY_CHANNEL_ID
        ).catch(() => null);

    if (!requestChannel || !requestChannel.isTextBased()) {
        return interaction.reply({
            content:
                'The inactivity request channel could not be found.',
            flags: MessageFlags.Ephemeral
        });
    }

    const startDate = new Date();

    const endDate = new Date(
        startDate.getTime() +
        days * 24 * 60 * 60 * 1000
    );

    const startTimestamp =
        Math.floor(startDate.getTime() / 1000);

    const endTimestamp =
        Math.floor(endDate.getTime() / 1000);

    const embed = new EmbedBuilder()
        .setColor(0x355E3B)
        .setTitle('Inactivity Request')
        .setDescription(
            `<@${interaction.user.id}> has requested an inactivity notice.`
        )
        .addFields(
            {
                name: 'User',
                value:
                    `<@${interaction.user.id}>\n` +
                    `\`${interaction.user.username}\``,
                inline: false
            },
            {
                name: 'User ID',
                value: `\`${interaction.user.id}\``,
                inline: false
            },
            {
                name: 'Reason',
                value:
                    `> ${reason.slice(0, 1000)}`,
                inline: false
            },
            {
                name: 'From',
                value:
                    `<t:${startTimestamp}:F>`,
                inline: true
            },
            {
                name: 'Until',
                value:
                    `<t:${endTimestamp}:F>`,
                inline: true
            },
            {
                name: 'Duration',
                value:
                    `${days} day${days === 1 ? '' : 's'}`,
                inline: true
            }
        )
        .setFooter({
            text: 'Inactivity Requests'
        })
        .setTimestamp();

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(
                    `inactivity_accept:${interaction.user.id}:${startTimestamp}:${endTimestamp}`
                )
                .setLabel('Accept')
                .setStyle(ButtonStyle.Success),

            new ButtonBuilder()
                .setCustomId(
                    `inactivity_deny:${interaction.user.id}`
                )
                .setLabel('Deny')
                .setStyle(ButtonStyle.Danger)
        );

    await requestChannel.send({
        embeds: [embed],
        components: [row]
    });

    await interaction.reply({
        content:
            'Your inactivity request has been submitted.',
        flags: MessageFlags.Ephemeral
    });
}

// ==========================================
// INACTIVITY BUTTONS
// ==========================================

async function handleInactivityButton(interaction) {
    const parts = interaction.customId.split(':');

    const action = parts[0];
    const targetId = parts[1];
    const startTimestamp = parts[2] || null;
    const endTimestamp = parts[3] || null;

    if (
        action !== 'inactivity_accept' &&
        action !== 'inactivity_deny'
    ) {
        return;
    }

    if (!interaction.guild) {
        return interaction.reply({
            content:
                'This action can only be used in a server.',
            flags: MessageFlags.Ephemeral
        });
    }

    const moderator =
        await interaction.guild.members.fetch(
            interaction.user.id
        ).catch(() => null);

    if (!moderator) {
        return interaction.reply({
            content:
                'Unable to verify your staff rank.',
            flags: MessageFlags.Ephemeral
        });
    }

    if (
        !hasCommandPermission(
            moderator,
            'inactivity'
        )
    ) {
        return interaction.reply({
            content:
                'You do not have permission to process inactivity requests.',
            flags: MessageFlags.Ephemeral
        });
    }

    const requestUser =
        await interaction.guild.members.fetch(
            targetId
        ).catch(() => null);

    if (!requestUser) {
        return interaction.reply({
            content:
                'The requested member is no longer in the server.',
            flags: MessageFlags.Ephemeral
        });
    }

    // ==========================================
    // DENY
    // ==========================================

    if (action === 'inactivity_deny') {
        const originalEmbed =
            interaction.message.embeds[0];

        const deniedEmbed =
            originalEmbed
                ? EmbedBuilder.from(originalEmbed)
                : new EmbedBuilder()
                    .setTitle('Inactivity Request');

        deniedEmbed
            .setColor(0x8B0000)
            .addFields({
                name: 'Decision',
                value:
                    `Denied by <@${interaction.user.id}>`,
                inline: false
            })
            .setFooter({
                text: 'Inactivity Requests'
            });

        await interaction.message.edit({
            embeds: [deniedEmbed],
            components: []
        });

        try {
            await requestUser.send(
                `Your inactivity request in ${interaction.guild.name} has been denied by ${interaction.user.username}.`
            );
        } catch (error) {
            console.error(
                'Unable to DM inactivity denial:',
                error
            );
        }

        await sendAudit({
            action: 'Inactivity Request Denied',
            userId: requestUser.id,
            username: requestUser.user.username,
            executorId: interaction.user.id,
            executorUsername: interaction.user.username,
            targetId: requestUser.id,
            targetName: requestUser.user.username,
            details:
                `Request denied by ${interaction.user.username}.`
        });

        return interaction.reply({
            content:
                'Inactivity request denied.',
            flags: MessageFlags.Ephemeral
        });
    }

    // ==========================================
    // ACCEPT
    // ==========================================

    const hiatusRole =
        interaction.guild.roles.cache.find(
            role => role.name === HIATUS_ROLE_NAME
        );

    if (!hiatusRole) {
        return interaction.reply({
            content:
                `The role "${HIATUS_ROLE_NAME}" could not be found.`,
            flags: MessageFlags.Ephemeral
        });
    }

    if (
        hiatusRole.position >=
        interaction.guild.members.me.roles.highest.position
    ) {
        return interaction.reply({
            content:
                `I cannot assign "${HIATUS_ROLE_NAME}" because that role is above my highest role.`,
            flags: MessageFlags.Ephemeral
        });
    }

    try {
        await requestUser.roles.add(
            hiatusRole,
            `Inactivity request approved by ${interaction.user.username}`
        );
    } catch (error) {
        console.error(
            'Hiatus role assignment error:',
            error
        );

        return interaction.reply({
            content:
                'I could not assign the Hiatus Notice role.',
            flags: MessageFlags.Ephemeral
        });
    }

    const originalEmbed =
        interaction.message.embeds[0];

    const acceptedEmbed =
        originalEmbed
            ? EmbedBuilder.from(originalEmbed)
            : new EmbedBuilder()
                .setTitle('Inactivity Request');

    acceptedEmbed
        .setColor(0x355E3B)
        .addFields({
            name: 'Decision',
            value:
                `Accepted by <@${interaction.user.id}>`,
            inline: false
        })
        .setFooter({
            text: 'Inactivity Requests'
        });

    await interaction.message.edit({
        embeds: [acceptedEmbed],
        components: []
    });

    try {
        await requestUser.send(
            `Your inactivity request in ${interaction.guild.name} has been accepted by ${interaction.user.username}.\n\n` +
            `The **${HIATUS_ROLE_NAME}** role has been added to you.\n` +
            `Your inactivity period ends <t:${endTimestamp}:F>.`
        );
    } catch (error) {
        console.error(
            'Unable to DM inactivity approval:',
            error
        );
    }

    await sendAudit({
        action: 'Inactivity Request Accepted',
        userId: requestUser.id,
        username: requestUser.user.username,
        executorId: interaction.user.id,
        executorUsername: interaction.user.username,
        targetId: requestUser.id,
        targetName: requestUser.user.username,
        details:
            `**From:** <t:${startTimestamp}:F>\n` +
            `**Until:** <t:${endTimestamp}:F>\n` +
            `**Role:** ${HIATUS_ROLE_NAME}`
    });

    return interaction.reply({
        content:
            `Inactivity request approved. ${HIATUS_ROLE_NAME} has been assigned.`,
        flags: MessageFlags.Ephemeral
    });
}

// ==========================================
// READY
// ==========================================

client.once('clientReady', async () => {
    console.log(
        `Bot is online as ${client.user.tag}`
    );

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
// MESSAGE DELETED
// ==========================================

client.on('messageDelete', async message => {
    try {
        if (!message.guild) return;

        const entry = await getRecentAuditEntry(
            message.guild,
            AuditLogEvent.MessageDelete,
            message.author?.id
        );

        const executor =
            await auditExecutor(entry);

        const content =
            message.content ||
            'Message content unavailable';

        await sendAudit({
            action: 'Message Deleted',
            userId:
                message.author?.id || null,
            username:
                message.author?.username || null,
            executorId:
                executor.id,
            executorUsername:
                executor.username,
            channel:
                message.channel,
            details:
                `**Message ID:** \`${message.id}\`\n` +
                `**Content:** ${content.slice(0, 1000)}`
        });
    } catch (error) {
        console.error(
            'Message delete audit error:',
            error
        );
    }
});

// ==========================================
// MESSAGE EDITED
// ==========================================

client.on(
    'messageUpdate',
    async (oldMessage, newMessage) => {
        try {
            if (!newMessage.guild) return;

            if (
                oldMessage.content ===
                newMessage.content
            ) {
                return;
            }

            await sendAudit({
                action: 'Message Edited',
                userId:
                    newMessage.author?.id || null,
                username:
                    newMessage.author?.username || null,
                executorId:
                    newMessage.author?.id || null,
                executorUsername:
                    newMessage.author?.username || null,
                channel:
                    newMessage.channel,
                details:
                    `**Message ID:** \`${newMessage.id}\`\n` +
                    `**Before:** ${String(
                        oldMessage.content ||
                        'Unavailable'
                    ).slice(0, 450)}\n` +
                    `**After:** ${String(
                        newMessage.content ||
                        'Unavailable'
                    ).slice(0, 450)}`
            });
        } catch (error) {
            console.error(
                'Message edit audit error:',
                error
            );
        }
    }
);

// ==========================================
// MEMBER BANNED
// ==========================================

client.on('guildBanAdd', async banInfo => {
    try {
        const guild = banInfo.guild;
        const user = banInfo.user;

        const entry =
            await getRecentAuditEntry(
                guild,
                AuditLogEvent.MemberBanAdd,
                user.id
            );

        const executor =
            await auditExecutor(entry);

        await sendAudit({
            action: 'Member Banned',
            userId: user.id,
            username: user.username,
            executorId: executor.id,
            executorUsername: executor.username,
            targetId: user.id,
            targetName: user.username,
            reason:
                entry?.reason ||
                'No reason provided'
        });
    } catch (error) {
        console.error(
            'Ban audit error:',
            error
        );
    }
});

// ==========================================
// MEMBER KICKED / LEFT
// ==========================================

client.on(
    'guildMemberRemove',
    async member => {
        try {
            const guild = member.guild;

            const entry =
                await getRecentAuditEntry(
                    guild,
                    AuditLogEvent.MemberKick,
                    member.id
                );

            if (!entry) {
                await sendAudit({
                    action: 'Member Left',
                    userId: member.id,
                    username:
                        member.user?.username ||
                        'Unknown',
                    details:
                        'Member left the server.'
                });

                return;
            }

            const executor =
                await auditExecutor(entry);

            await sendAudit({
                action: 'Member Kicked',
                userId: member.id,
                username:
                    member.user?.username ||
                    'Unknown',
                executorId: executor.id,
                executorUsername:
                    executor.username,
                targetId: member.id,
                targetName:
                    member.user?.username ||
                    'Unknown',
                reason:
                    entry.reason ||
                    'No reason provided'
            });
        } catch (error) {
            console.error(
                'Member remove audit error:',
                error
            );
        }
    }
);

// ==========================================
// TIMEOUT / TIMEOUT REMOVED / ROLES
// ==========================================

client.on(
    'guildMemberUpdate',
    async (oldMember, newMember) => {
        try {
            const oldTimeout =
                oldMember.communicationDisabledUntilTimestamp;

            const newTimeout =
                newMember.communicationDisabledUntilTimestamp;

            if (!oldTimeout && newTimeout) {
                const entry =
                    await getRecentAuditEntry(
                        newMember.guild,
                        AuditLogEvent.MemberUpdate,
                        newMember.id
                    );

                const executor =
                    await auditExecutor(entry);

                await sendAudit({
                    action: 'Member Timed Out',
                    userId: newMember.id,
                    username:
                        newMember.user.username,
                    executorId: executor.id,
                    executorUsername:
                        executor.username,
                    targetId: newMember.id,
                    targetName:
                        newMember.user.username,
                    details:
                        `**Until:** <t:${Math.floor(
                            newTimeout / 1000
                        )}:F>`
                });

                return;
            }

            if (oldTimeout && !newTimeout) {
                const entry =
                    await getRecentAuditEntry(
                        newMember.guild,
                        AuditLogEvent.MemberUpdate,
                        newMember.id
                    );

                const executor =
                    await auditExecutor(entry);

                await sendAudit({
                    action: 'Timeout Removed',
                    userId: newMember.id,
                    username:
                        newMember.user.username,
                    executorId: executor.id,
                    executorUsername:
                        executor.username,
                    targetId: newMember.id,
                    targetName:
                        newMember.user.username,
                    details:
                        'The member timeout was removed.'
                });

                return;
            }

            const oldRoles =
                new Set(
                    oldMember.roles.cache.keys()
                );

            const newRoles =
                new Set(
                    newMember.roles.cache.keys()
                );

            const addedRoleIds =
                [...newRoles].filter(
                    id => !oldRoles.has(id)
                );

            const removedRoleIds =
                [...oldRoles].filter(
                    id => !newRoles.has(id)
                );

            if (
                addedRoleIds.length ||
                removedRoleIds.length
            ) {
                const entry =
                    await getRecentAuditEntry(
                        newMember.guild,
                        AuditLogEvent.MemberRoleUpdate,
                        newMember.id
                    );

                const executor =
                    await auditExecutor(entry);

                for (const roleId of addedRoleIds) {
                    const role =
                        newMember.guild.roles.cache.get(
                            roleId
                        );

                    if (!role) continue;

                    await sendAudit({
                        action: 'Role Added',
                        userId: newMember.id,
                        username:
                            newMember.user.username,
                        executorId:
                            executor.id,
                        executorUsername:
                            executor.username,
                        targetId: role.id,
                        targetName: role.name,
                        details:
                            `**Role:** <@&${role.id}>`
                    });
                }

                for (const roleId of removedRoleIds) {
                    const role =
                        oldMember.guild.roles.cache.get(
                            roleId
                        );

                    if (!role) continue;

                    await sendAudit({
                        action: 'Role Removed',
                        userId: newMember.id,
                        username:
                            newMember.user.username,
                        executorId:
                            executor.id,
                        executorUsername:
                            executor.username,
                        targetId: role.id,
                        targetName: role.name,
                        details:
                            `**Role:** \`${role.name}\``
                    });
                }
            }
        } catch (error) {
            console.error(
                'Member update audit error:',
                error
            );
        }
    }
);

// ==========================================
// CHANNEL LOCKED / UNLOCKED / UPDATED
// ==========================================

client.on(
    'channelUpdate',
    async (oldChannel, newChannel) => {
        try {
            if (!newChannel.guild) return;

            const oldOverwrite =
                oldChannel.permissionOverwrites.cache.get(
                    newChannel.guild.roles.everyone.id
                );

            const newOverwrite =
                newChannel.permissionOverwrites.cache.get(
                    newChannel.guild.roles.everyone.id
                );

            const oldSend =
                oldOverwrite?.deny.has(
                    PermissionsBitField.Flags.SendMessages
                );

            const newSend =
                newOverwrite?.deny.has(
                    PermissionsBitField.Flags.SendMessages
                );

            if (
                oldSend !== newSend &&
                (oldSend || newSend)
            ) {
                const entry =
                    await getRecentAuditEntry(
                        newChannel.guild,
                        AuditLogEvent.ChannelOverwriteUpdate,
                        newChannel.id
                    );

                const executor =
                    await auditExecutor(entry);

                await sendAudit({
                    action:
                        newSend
                            ? 'Channel Locked'
                            : 'Channel Unlocked',
                    executorId: executor.id,
                    executorUsername:
                        executor.username,
                    channel: newChannel,
                    details:
                        newSend
                            ? 'Sending messages was disabled for @everyone.'
                            : 'Sending messages was enabled for @everyone.'
                });

                return;
            }

            const changes = [];

            if (
                oldChannel.name !==
                newChannel.name
            ) {
                changes.push(
                    `**Name:** \`${oldChannel.name}\` → \`${newChannel.name}\``
                );
            }

            if (
                'topic' in oldChannel &&
                oldChannel.topic !==
                newChannel.topic
            ) {
                changes.push(
                    '**Topic:** Channel topic changed.'
                );
            }

            if (
                oldChannel.parentId !==
                newChannel.parentId
            ) {
                changes.push(
                    '**Category:** Channel category changed.'
                );
            }

            if (
                oldChannel.position !==
                newChannel.position
            ) {
                changes.push(
                    '**Position:** Channel position changed.'
                );
            }

            if (!changes.length) {
                return;
            }

            const entry =
                await getRecentAuditEntry(
                    newChannel.guild,
                    AuditLogEvent.ChannelUpdate,
                    newChannel.id
                );

            const executor =
                await auditExecutor(entry);

            await sendAudit({
                action: 'Channel Updated',
                executorId: executor.id,
                executorUsername:
                    executor.username,
                channel: newChannel,
                details:
                    changes.join('\n')
            });
        } catch (error) {
            console.error(
                'Channel update audit error:',
                error
            );
        }
    }
);

// ==========================================
// CHANNEL CREATED
// ==========================================

client.on(
    'channelCreate',
    async channel => {
        try {
            if (!channel.guild) return;

            const entry =
                await getRecentAuditEntry(
                    channel.guild,
                    AuditLogEvent.ChannelCreate,
                    channel.id
                );

            const executor =
                await auditExecutor(entry);

            await sendAudit({
                action: 'Channel Created',
                executorId: executor.id,
                executorUsername:
                    executor.username,
                channel,
                details:
                    `**Name:** \`${channel.name}\`\n` +
                    `**Channel ID:** \`${channel.id}\`\n` +
                    `**Type:** ${channel.type}`
            });
        } catch (error) {
            console.error(
                'Channel create audit error:',
                error
            );
        }
    }
);

// ==========================================
// CHANNEL DELETED
// ==========================================

client.on(
    'channelDelete',
    async channel => {
        try {
            if (!channel.guild) return;

            const entry =
                await getRecentAuditEntry(
                    channel.guild,
                    AuditLogEvent.ChannelDelete,
                    channel.id
                );

            const executor =
                await auditExecutor(entry);

            await sendAudit({
                action: 'Channel Deleted',
                executorId: executor.id,
                executorUsername:
                    executor.username,
                details:
                    `**Name:** \`${channel.name}\`\n` +
                    `**Channel ID:** \`${channel.id}\``
            });
        } catch (error) {
            console.error(
                'Channel delete audit error:',
                error
            );
        }
    }
);

// ==========================================
// ROLE CREATED
// ==========================================

client.on(
    'roleCreate',
    async role => {
        try {
            const entry =
                await getRecentAuditEntry(
                    role.guild,
                    AuditLogEvent.RoleCreate,
                    role.id
                );

            const executor =
                await auditExecutor(entry);

            await sendAudit({
                action: 'Role Created',
                executorId: executor.id,
                executorUsername:
                    executor.username,
                details:
                    `**Role:** <@&${role.id}>\n` +
                    `**Role Name:** \`${role.name}\`\n` +
                    `**Role ID:** \`${role.id}\``
            });
        } catch (error) {
            console.error(
                'Role create audit error:',
                error
            );
        }
    }
);

// ==========================================
// ROLE DELETED
// ==========================================

client.on(
    'roleDelete',
    async role => {
        try {
            const entry =
                await getRecentAuditEntry(
                    role.guild,
                    AuditLogEvent.RoleDelete,
                    role.id
                );

            const executor =
                await auditExecutor(entry);

            await sendAudit({
                action: 'Role Deleted',
                executorId: executor.id,
                executorUsername:
                    executor.username,
                details:
                    `**Role Name:** \`${role.name}\`\n` +
                    `**Role ID:** \`${role.id}\``
            });
        } catch (error) {
            console.error(
                'Role delete audit error:',
                error
            );
        }
    }
);

// ==========================================
// ROLE UPDATED
// ==========================================

client.on(
    'roleUpdate',
    async (oldRole, newRole) => {
        try {
            const changes = [];

            if (
                oldRole.name !==
                newRole.name
            ) {
                changes.push(
                    `**Name:** \`${oldRole.name}\` → \`${newRole.name}\``
                );
            }

            if (
                oldRole.color !==
                newRole.color
            ) {
                changes.push(
                    '**Color:** Role color changed.'
                );
            }

            if (
                oldRole.hoist !==
                newRole.hoist
            ) {
                changes.push(
                    '**Hoisted:** Hoist setting changed.'
                );
            }

            if (
                oldRole.mentionable !==
                newRole.mentionable
            ) {
                changes.push(
                    '**Mentionable:** Mentionable setting changed.'
                );
            }

            if (
                oldRole.permissions.bitfield !==
                newRole.permissions.bitfield
            ) {
                changes.push(
                    '**Permissions:** Role permissions changed.'
                );
            }

            if (!changes.length) {
                return;
            }

            const entry =
                await getRecentAuditEntry(
                    newRole.guild,
                    AuditLogEvent.RoleUpdate,
                    newRole.id
                );

            const executor =
                await auditExecutor(entry);

            await sendAudit({
                action: 'Role Updated',
                executorId: executor.id,
                executorUsername:
                    executor.username,
                details:
                    `**Role:** \`${newRole.name}\`\n` +
                    changes.join('\n')
            });
        } catch (error) {
            console.error(
                'Role update audit error:',
                error
            );
        }
    }
);

// ==========================================
// MEMBER JOINED
// ==========================================

client.on(
    'guildMemberAdd',
    async member => {
        try {
            await sendAudit({
                action: 'Member Joined',
                userId: member.id,
                username:
                    member.user.username,
                details:
                    `**Account Created:** <t:${Math.floor(
                        member.user.createdTimestamp / 1000
                    )}:F>`
            });
        } catch (error) {
            console.error(
                'Member join audit error:',
                error
            );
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
            // ==========================================
            // BUTTONS
            // ==========================================

            if (interaction.isButton()) {
                if (
                    interaction.customId.startsWith(
                        'inactivity_'
                    )
                ) {
                    await handleInactivityButton(
                        interaction
                    );
                }

                return;
            }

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
                            'This command can only be used in a server.',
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
                            'You do not have the required rank to use this command.',
                        flags: MessageFlags.Ephemeral
                    });
                }
            }

            // ==========================================
            // INACTIVITY
            // ==========================================

            if (
                commandName === 'inactivity'
            ) {
                await createInactivityRequest(
                    interaction
                );

                return;
            }

            // ==========================================
            // COMMAND ROUTING
            // ==========================================

            if (
                commandName === 'profile'
            ) {
                await profile.execute(
                    interaction
                );
                return;
            }

            if (
                commandName === 'marks'
            ) {
                await marks.execute(
                    interaction
                );
                return;
            }

            if (
                commandName === 'purge'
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
                commandName === 'kick'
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
                commandName === 'history'
            ) {
                await history.execute(
                    interaction
                );
                return;
            }

            if (
                commandName === 'modlogs'
            ) {
                await modlogs.execute(
                    interaction
                );
                return;
            }

            if (
                commandName === 'cases'
            ) {
                await cases.execute(
                    interaction
                );
                return;
            }

            if (
                commandName === 'staffhistory'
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
                'Command/interaction error:',
                error
            );

            try {
                if (
                    interaction.replied ||
                    interaction.deferred
                ) {
                    await interaction.followUp({
                        content:
                            'There was an error while processing this request.',
                        flags: MessageFlags.Ephemeral
                    });
                } else {
                    await interaction.reply({
                        content:
                            'There was an error while processing this request.',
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
        console.log('Login successful.');
    })
    .catch(error => {
        console.error(
            'Login error:',
            error
        );
    });