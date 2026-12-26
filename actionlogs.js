
const {
    EmbedBuilder
} = require('discord.js');

const fs = require('fs');
const path = require('path');

const DATA_DIR =
    process.env.DATA_DIR || path.join(__dirname, 'data');

const CASES_FILE =
    path.join(DATA_DIR, 'moderation-history.json');

function ensureDataDirectory() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
}

function loadCases() {
    ensureDataDirectory();

    if (!fs.existsSync(CASES_FILE)) {
        return [];
    }

    const raw = fs.readFileSync(CASES_FILE, 'utf8');

    if (!raw.trim()) {
        return [];
    }

    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
        throw new Error('moderation-history.json must contain an array.');
    }

    return parsed;
}

function saveCases(cases) {
    ensureDataDirectory();

    const tempFile = `${CASES_FILE}.tmp`;

    fs.writeFileSync(
        tempFile,
        JSON.stringify(cases, null, 2),
        'utf8'
    );

    fs.renameSync(tempFile, CASES_FILE);
}

function getUserData(user) {
    if (!user) {
        return {
            id: null,
            username: 'Unknown'
        };
    }

    return {
        id: user.id || null,
        username: user.username || user.tag || 'Unknown'
    };
}

async function sendServerAuditLog({
    client,
    action,
    userId,
    username,
    executorId,
    executorUsername,
    channel,
    targetId,
    targetName,
    reason,
    details
}) {
    const logChannelId = process.env.LOG_CHANNEL_ID;

    if (!client || !logChannelId) {
        return null;
    }

    const logChannel = await client.channels
        .fetch(logChannelId)
        .catch(() => null);

    if (!logChannel || !logChannel.isTextBased()) {
        return null;
    }

    const embed = new EmbedBuilder()
        .setColor(0x355E3B)
        .setTitle(`Moderation Action: ${action || 'Unknown'}`)
        .addFields(
            {
                name: 'User',
                value: targetId
                    ? `<@${targetId}> (${targetName || 'Unknown'})`
                    : userId
                        ? `<@${userId}> (${username || 'Unknown'})`
                        : 'Unknown',
                inline: false
            },
            {
                name: 'Moderator',
                value: executorId
                    ? `<@${executorId}> (${executorUsername || 'Unknown'})`
                    : 'Unknown',
                inline: false
            },
            {
                name: 'Reason',
                value: String(reason || 'No reason provided').slice(0, 1024),
                inline: false
            }
        )
        .setTimestamp();

    if (channel) {
        embed.addFields({
            name: 'Channel',
            value: `<#${channel.id || channel}>`,
            inline: true
        });
    }

    if (details) {
        embed.addFields({
            name: 'Details',
            value: String(details).slice(0, 1024),
            inline: false
        });
    }

    return logChannel.send({
        embeds: [embed]
    });
}

async function sendActionLog({
    client,
    action,
    target,
    moderator,
    reason,
    channel,
    extra,
    details,
    guildId
}) {
    const targetData = getUserData(target);
    const moderatorData = getUserData(moderator);

    const timestamp = Date.now();

    const caseData = {
        id: `CASE-${timestamp}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        caseId: `CASE-${timestamp}`,
        action: action || 'Unknown',

        target: targetData,
        targetId: targetData.id,

        moderator: moderatorData,
        moderatorId: moderatorData.id,

        reason: String(reason || 'No reason provided'),
        details: details || extra || null,

        guildId: guildId || channel?.guildId || null,
        channelId: channel?.id || null,

        timestamp
    };

    // Save the case before attempting to send the audit embed.
    const cases = loadCases();
    cases.push(caseData);
    saveCases(cases);

    try {
        await sendServerAuditLog({
            client,
            action: caseData.action,
            targetId: targetData.id,
            targetName: targetData.username,
            executorId: moderatorData.id,
            executorUsername: moderatorData.username,
            channel,
            reason: caseData.reason,
            details: caseData.details
        });
    } catch (error) {
        console.error('Could not send moderation audit log:', error);
    }

    return caseData;
}

module.exports = {
    sendActionLog,
    sendServerAuditLog,
    loadCases,
    saveCases
};
