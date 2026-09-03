const {
    SlashCommandBuilder,
    EmbedBuilder,
    MessageFlags
} = require('discord.js');

const fs = require('fs');
const path = require('path');
const {
    hasCommandPermission
} = require('./permissions.js');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const NOTES_FILE = path.join(DATA_DIR, 'notes.json');

function ensureData() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    if (!fs.existsSync(NOTES_FILE)) {
        fs.writeFileSync(NOTES_FILE, '{}', 'utf8');
    }
}

function loadNotes() {
    ensureData();

    try {
        const data = fs.readFileSync(NOTES_FILE, 'utf8');
        return data.trim() ? JSON.parse(data) : {};
    } catch {
        return {};
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('notes')
        .setDescription('View staff notes for a user')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user')
                .setRequired(true)
        ),

    async execute(interaction) {
        if (!hasCommandPermission(interaction.member, 'notes')) {
            return interaction.reply({
                content: '❌ You do not have permission to use this command.',
                flags: MessageFlags.Ephemeral
            });
        }

        const user = interaction.options.getUser('user');
        const notes = loadNotes();
        const userNotes = Array.isArray(notes[user.id])
            ? notes[user.id]
            : [];

        if (!userNotes.length) {
            return interaction.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(0x355E3B)
                        .setTitle('Staff Notes')
                        .setDescription(`**${user.username} has no staff notes.**`)
                        .setFooter({ text: 'Moderation System' })
                        .setTimestamp()
                ]
            });
        }

        const description = userNotes.map((note, index) => {
            const date = note.timestamp
                ? `<t:${Math.floor(note.timestamp / 1000)}:f>`
                : 'Unknown';

            return [
                `**Note #${index + 1}**`,
                `> ${note.content}`,
                `**Added by:** <@${note.moderatorId}>`,
                `**Date:** ${date}`,
                `**ID:** \`${note.id}\``
            ].join('\n');
        }).join('\n\n');

        return interaction.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle('Staff Notes')
                    .setDescription(
                        `**Notes for ${user.username}**\n\n${description.slice(0, 4000)}`
                    )
                    .setFooter({ text: 'Moderation System' })
                    .setTimestamp()
            ]
        });
    }
};