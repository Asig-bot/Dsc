const {
    Client,
    GatewayIntentBits,
    REST,
    Routes,
    MessageFlags,
    AuditLogEvent,
    EmbedBuilder,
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
const inactivity = require('./inactivity.js');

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

if (!TOKEN) {
    console.error(
        'TOKEN environment variable is missing.'
    );

    process.exit(1);
}


/*
==================================================
CLIENT
==================================================
*/

const client = new Client({

    intents: [

        GatewayIntentBits.Guilds,

        GatewayIntentBits.GuildMembers,

        GatewayIntentBits.GuildMessages,

        GatewayIntentBits.MessageContent

    ]

});


/*
==================================================
COMMAND JSON
==================================================
*/

function commandJSON(data) {

    if (Array.isArray(data)) {

        return data.map(
            command => command.toJSON()
        );

    }

    if (
        data &&
        typeof data.toJSON === 'function'
    ) {

        return data.toJSON();

    }

    throw new TypeError(
        'Invalid command data.'
    );

}


/*
==================================================
COMMANDS
==================================================
*/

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

    commandJSON(inactivity.data)

];


/*
==================================================
REST
==================================================
*/

const rest = new REST({

    version: '10'

}).setToken(TOKEN);


/*
==================================================
AUDIT LOG HELPERS
==================================================
*/

async function getRecentAuditEntry(
    guild,
    type,
    targetId,
    maxAge = 10000
) {

    try {

        const logs =
            await guild.fetchAuditLogs({

                type,

                limit: 10

            });


        const entry =
            logs.entries.find(
                entry => {

                    if (
                        targetId &&
                        entry.target?.id !==
                            targetId
                    ) {

                        return false;

                    }


                    return (

                        Date.now() -
                        entry.createdTimestamp <=
                        maxAge

                    );

                }
            );


        return entry || null;

    } catch (error) {

        console.error(
            'Audit log fetch error:',
            error
        );

        return null;

    }

}


async function auditExecutor(
    entry
) {

    if (!entry?.executor) {

        return {

            id:
                null,

            username:
                null

        };

    }


    return {

        id:
            entry.executor.id,

        username:
            entry.executor.username ||
            entry.executor.tag ||
            'Unknown'

    };

}


async function sendAudit(
    options
) {

    try {

        await sendServerAuditLog({

            client,

            ...options

        });

    } catch (error) {

        console.error(
            'Server audit send error:',
            error
        );

    }

}


/*
==================================================
READY
==================================================
*/

client.once(

    'clientReady',

    async () => {

        console.log(
            `Bot is online as ${client.user.tag}`
        );


        /*
        ==========================================
        START INACTIVITY EXPIRATION SYSTEM
        ==========================================
        */

        try {

            if (
                typeof inactivity.startExpirationChecker ===
                'function'
            ) {

                inactivity.startExpirationChecker(
                    client
                );

                console.log(
                    'Inactivity expiration system started.'
                );

            } else {

                console.warn(
                    'Inactivity expiration checker is not available.'
                );

            }

        } catch (error) {

            console.error(
                'Could not start inactivity expiration system:',
                error
            );

        }


        /*
        ==========================================
        REGISTER COMMANDS
        ==========================================
        */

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

                    body:
                        commands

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


/*
==================================================
MESSAGE DELETE
==================================================
*/

client.on(

    'messageDelete',

    async message => {

        try {

            if (!message.guild) {
                return;
            }


            const entry =
                await getRecentAuditEntry(

                    message.guild,

                    AuditLogEvent.MessageDelete,

                    message.author?.id

                );


            const executor =
                await auditExecutor(
                    entry
                );


            const content =
                message.content ||
                'Message content unavailable';


            await sendAudit({

                action:
                    'Message Deleted',

                userId:
                    message.author?.id ||
                    null,

                username:
                    message.author?.username ||
                    null,

                executorId:
                    executor.id,

                executorUsername:
                    executor.username,

                channel:
                    message.channel,

                targetId:
                    message.id,

                targetName:
                    message.author?.username ||
                    'Unknown',

                details:
                    `**Message ID:** \`${message.id}\`\n` +
                    `**Content:** ${content.slice(
                        0,
                        1000
                    )}`

            });

        } catch (error) {

            console.error(
                'Message delete audit error:',
                error
            );

        }

    }

);


/*
==================================================
MESSAGE UPDATE
==================================================
*/

client.on(

    'messageUpdate',

    async (
        oldMessage,
        newMessage
    ) => {

        try {

            if (!newMessage.guild) {
                return;
            }


            if (
                oldMessage.content ===
                newMessage.content
            ) {

                return;

            }


            await sendAudit({

                action:
                    'Message Edited',

                userId:
                    newMessage.author?.id ||
                    null,

                username:
                    newMessage.author?.username ||
                    null,

                executorId:
                    newMessage.author?.id ||
                    null,

                executorUsername:
                    newMessage.author?.username ||
                    null,

                channel:
                    newMessage.channel,

                targetId:
                    newMessage.id,

                targetName:
                    newMessage.author?.username ||
                    'Unknown',

                details:
                    `**Message ID:** \`${newMessage.id}\`\n` +
                    `**Before:** ${String(
                        oldMessage.content ||
                        'Unavailable'
                    ).slice(
                        0,
                        450
                    )}\n` +
                    `**After:** ${String(
                        newMessage.content ||
                        'Unavailable'
                    ).slice(
                        0,
                        450
                    )}`

            });

        } catch (error) {

            console.error(
                'Message edit audit error:',
                error
            );

        }

    }

);


/*
==================================================
BAN
==================================================
*/

client.on(

    'guildBanAdd',

    async banInfo => {

        try {

            const guild =
                banInfo.guild;

            const user =
                banInfo.user;


            const entry =
                await getRecentAuditEntry(

                    guild,

                    AuditLogEvent.MemberBanAdd,

                    user.id

                );


            const executor =
                await auditExecutor(
                    entry
                );


            await sendAudit({

                action:
                    'Member Banned',

                userId:
                    user.id,

                username:
                    user.username,

                executorId:
                    executor.id,

                executorUsername:
                    executor.username,

                targetId:
                    user.id,

                targetName:
                    user.username,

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

    }

);


/*
==================================================
MEMBER REMOVE
==================================================
*/

client.on(

    'guildMemberRemove',

    async member => {

        try {

            const entry =
                await getRecentAuditEntry(

                    member.guild,

                    AuditLogEvent.MemberKick,

                    member.id

                );


            if (!entry) {

                await sendAudit({

                    action:
                        'Member Left',

                    userId:
                        member.id,

                    username:
                        member.user?.username ||
                        'Unknown',

                    targetId:
                        member.id,

                    targetName:
                        member.user?.username ||
                        'Unknown',

                    details:
                        'Member left the server.'

                });


                return;

            }


            const executor =
                await auditExecutor(
                    entry
                );


            await sendAudit({

                action:
                    'Member Kicked',

                userId:
                    member.id,

                username:
                    member.user?.username ||
                    'Unknown',

                executorId:
                    executor.id,

                executorUsername:
                    executor.username,

                targetId:
                    member.id,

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


/*
==================================================
MEMBER UPDATE
==================================================
*/

client.on(

    'guildMemberUpdate',

    async (
        oldMember,
        newMember
    ) => {

        try {

            const oldTimeout =
                oldMember
                    .communicationDisabledUntilTimestamp;


            const newTimeout =
                newMember
                    .communicationDisabledUntilTimestamp;


            /*
            ==========================================
            TIMEOUT ADDED
            ==========================================
            */

            if (
                !oldTimeout &&
                newTimeout
            ) {

                const entry =
                    await getRecentAuditEntry(

                        newMember.guild,

                        AuditLogEvent.MemberUpdate,

                        newMember.id

                    );


                const executor =
                    await auditExecutor(
                        entry
                    );


                await sendAudit({

                    action:
                        'Member Timed Out',

                    userId:
                        newMember.id,

                    username:
                        newMember.user.username,

                    executorId:
                        executor.id,

                    executorUsername:
                        executor.username,

                    targetId:
                        newMember.id,

                    targetName:
                        newMember.user.username,

                    reason:
                        entry?.reason ||
                        'No reason provided',

                    details:
                        `**Until:** <t:${Math.floor(
                            newTimeout / 1000
                        )}:F>`

                });


                return;

            }


            /*
            ==========================================
            TIMEOUT REMOVED
            ==========================================
            */

            if (
                oldTimeout &&
                !newTimeout
            ) {

                const entry =
                    await getRecentAuditEntry(

                        newMember.guild,

                        AuditLogEvent.MemberUpdate,

                        newMember.id

                    );


                const executor =
                    await auditExecutor(
                        entry
                    );


                await sendAudit({

                    action:
                        'Timeout Removed',

                    userId:
                        newMember.id,

                    username:
                        newMember.user.username,

                    executorId:
                        executor.id,

                    executorUsername:
                        executor.username,

                    targetId:
                        newMember.id,

                    targetName:
                        newMember.user.username,

                    reason:
                        entry?.reason ||
                        'No reason provided',

                    details:
                        'The member timeout was removed.'

                });


                return;

            }


            /*
            ==========================================
            ROLE CHANGES
            ==========================================
            */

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

                    id =>
                        !oldRoles.has(id)

                );


            const removedRoleIds =
                [...oldRoles].filter(

                    id =>
                        !newRoles.has(id)

                );


            if (
                !addedRoleIds.length &&
                !removedRoleIds.length
            ) {

                return;

            }


            const entry =
                await getRecentAuditEntry(

                    newMember.guild,

                    AuditLogEvent.MemberRoleUpdate,

                    newMember.id

                );


            const executor =
                await auditExecutor(
                    entry
                );


            /*
            ==========================================
            ROLES ADDED
            ==========================================
            */

            for (
                const roleId of addedRoleIds
            ) {

                const role =
                    newMember.guild.roles.cache.get(
                        roleId
                    );


                if (!role) {
                    continue;
                }


                await sendAudit({

                    action:
                        'Role Added',

                    userId:
                        newMember.id,

                    username:
                        newMember.user.username,

                    executorId:
                        executor.id,

                    executorUsername:
                        executor.username,

                    targetId:
                        role.id,

                    targetName:
                        role.name,

                    details:
                        `**Role:** <@&${role.id}>`

                });

            }


            /*
            ==========================================
            ROLES REMOVED
            ==========================================
            */

            for (
                const roleId of removedRoleIds
            ) {

                const role =
                    oldMember.guild.roles.cache.get(
                        roleId
                    );


                if (!role) {
                    continue;
                }


                await sendAudit({

                    action:
                        'Role Removed',

                    userId:
                        newMember.id,

                    username:
                        newMember.user.username,

                    executorId:
                        executor.id,

                    executorUsername:
                        executor.username,

                    targetId:
                        role.id,

                    targetName:
                        role.name,

                    details:
                        `**Role:** \`${role.name}\``

                });

            }

        } catch (error) {

            console.error(
                'Member update audit error:',
                error
            );

        }

    }

);


/*
==================================================
CHANNEL UPDATE
==================================================
*/

client.on(

    'channelUpdate',

    async (
        oldChannel,
        newChannel
    ) => {

        try {

            if (!newChannel.guild) {
                return;
            }


            const everyoneRole =
                newChannel.guild.roles.everyone;


            const oldOverwrite =
                oldChannel
                    .permissionOverwrites
                    .cache
                    .get(
                        everyoneRole.id
                    );


            const newOverwrite =
                newChannel
                    .permissionOverwrites
                    .cache
                    .get(
                        everyoneRole.id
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
                    await auditExecutor(
                        entry
                    );


                await sendAudit({

                    action:
                        newSend
                            ? 'Channel Locked'
                            : 'Channel Unlocked',

                    executorId:
                        executor.id,

                    executorUsername:
                        executor.username,

                    channel:
                        newChannel,

                    targetId:
                        newChannel.id,

                    targetName:
                        newChannel.name,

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
                await auditExecutor(
                    entry
                );


            await sendAudit({

                action:
                    'Channel Updated',

                executorId:
                    executor.id,

                executorUsername:
                    executor.username,

                channel:
                    newChannel,

                targetId:
                    newChannel.id,

                targetName:
                    newChannel.name,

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


/*
==================================================
CHANNEL CREATE
==================================================
*/

client.on(

    'channelCreate',

    async channel => {

        try {

            if (!channel.guild) {
                return;
            }


            const entry =
                await getRecentAuditEntry(

                    channel.guild,

                    AuditLogEvent.ChannelCreate,

                    channel.id

                );


            const executor =
                await auditExecutor(
                    entry
                );


            await sendAudit({

                action:
                    'Channel Created',

                executorId:
                    executor.id,

                executorUsername:
                    executor.username,

                channel,

                targetId:
                    channel.id,

                targetName:
                    channel.name,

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


/*
==================================================
CHANNEL DELETE
==================================================
*/

client.on(

    'channelDelete',

    async channel => {

        try {

            if (!channel.guild) {
                return;
            }


            const entry =
                await getRecentAuditEntry(

                    channel.guild,

                    AuditLogEvent.ChannelDelete,

                    channel.id

                );


            const executor =
                await auditExecutor(
                    entry
                );


            await sendAudit({

                action:
                    'Channel Deleted',

                executorId:
                    executor.id,

                executorUsername:
                    executor.username,

                targetId:
                    channel.id,

                targetName:
                    channel.name,

                details:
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


/*
==================================================
ROLE CREATE
==================================================
*/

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
                await auditExecutor(
                    entry
                );


            await sendAudit({

                action:
                    'Role Created',

                executorId:
                    executor.id,

                executorUsername:
                    executor.username,

                targetId:
                    role.id,

                targetName:
                    role.name,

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


/*
==================================================
ROLE DELETE
==================================================
*/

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
                await auditExecutor(
                    entry
                );


            await sendAudit({

                action:
                    'Role Deleted',

                executorId:
                    executor.id,

                executorUsername:
                    executor.username,

                targetId:
                    role.id,

                targetName:
                    role.name,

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


/*
==================================================
ROLE UPDATE
==================================================
*/

client.on(

    'roleUpdate',

    async (
        oldRole,
        newRole
    ) => {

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
                await auditExecutor(
                    entry
                );


            await sendAudit({

                action:
                    'Role Updated',

                executorId:
                    executor.id,

                executorUsername:
                    executor.username,

                targetId:
                    newRole.id,

                targetName:
                    newRole.name,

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


/*
==================================================
MEMBER JOIN
==================================================
*/

client.on(

    'guildMemberAdd',

    async member => {

        try {

            await sendAudit({

                action:
                    'Member Joined',

                userId:
                    member.id,

                username:
                    member.user.username,

                targetId:
                    member.id,

                targetName:
                    member.user.username,

                details:
                    `**Account Created:** <t:${Math.floor(
                        member.user.createdTimestamp /
                        1000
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


/*
==================================================
INTERACTIONS
==================================================
*/

client.on(

    'interactionCreate',

    async interaction => {

        try {

            /*
            ==========================================
            INACTIVITY INTERACTIONS
            ==========================================
            */

            if (
                interaction.isButton() ||
                interaction.isStringSelectMenu() ||
                interaction.isModalSubmit()
            ) {

                const isInactivityInteraction =
                    interaction.customId?.startsWith(
                        'inactivity_'
                    );


                if (
                    isInactivityInteraction
                ) {

                    /*
                    ==========================================
                    DURATION DROPDOWN
                    ==========================================
                    */

                    if (
                        interaction.isStringSelectMenu() &&
                        typeof inactivity.handleDurationSelect ===
                            'function'
                    ) {

                        await inactivity.handleDurationSelect(
                            interaction
                        );

                        return;

                    }


                    /*
                    ==========================================
                    ACCEPT / DENY BUTTON
                    ==========================================
                    */

                    if (
                        interaction.isButton() &&
                        typeof inactivity.handleButton ===
                            'function'
                    ) {

                        await inactivity.handleButton(
                            interaction
                        );

                        return;

                    }


                    return;

                }

            }


            /*
            ==========================================
            AUTOCOMPLETE
            ==========================================
            */

            if (
                interaction.isAutocomplete()
            ) {

                if (

                    warn.autocomplete &&

                    (

                        interaction.commandName ===
                            'warn' ||

                        interaction.commandName ===
                            'unwarn' ||

                        interaction.commandName ===
                            'viewwarns'

                    )

                ) {

                    await warn.autocomplete(
                        interaction
                    );

                }


                return;

            }


            /*
            ==========================================
            CHAT COMMAND
            ==========================================
            */

            if (
                !interaction.isChatInputCommand()
            ) {

                return;

            }


            const commandName =
                interaction.commandName;


            /*
            ==========================================
            PERMISSIONS
            ==========================================
            */

            if (
                COMMAND_RANKS[commandName]
            ) {

                if (
                    !interaction.guild
                ) {

                    return interaction.reply({

                        content:
                            'This command can only be used in a server.',

                        flags:
                            MessageFlags.Ephemeral

                    });

                }


                const member =
                    await interaction.guild.members
                        .fetch(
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

                        flags:
                            MessageFlags.Ephemeral

                    });

                }

            }


            /*
            ==========================================
            INACTIVITY COMMAND
            ==========================================
            */

            if (
                commandName ===
                'inactivity'
            ) {

                await inactivity.execute(
                    interaction
                );

                return;

            }


            /*
            ==========================================
            COMMAND ROUTING
            ==========================================
            */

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

                        flags:
                            MessageFlags.Ephemeral

                    });

                } else {

                    await interaction.reply({

                        content:
                            'There was an error while processing this request.',

                        flags:
                            MessageFlags.Ephemeral

                    });

                }

            } catch {}

        }

    }

);


/*
==================================================
LOGIN
==================================================
*/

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