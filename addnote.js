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

function saveNotes(notes) {
    ensureData();

    fs.writeFileSync(
        NOTES_FILE,
        JSON.stringify(notes, null, 2),
        'utf8'
    );
}

function createNoteId() {
    return `NOTE-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)
        .toUpperCase()}`;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('addnote')
        .setDescription('Add a staff note to a user')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user')
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                .setName('note')
                .setDescription('The note')
                .setRequired(true)
                .setMaxLength(1000)
        ),

    async execute(interaction) {
        if (!hasCommandPermission(interaction.member, 'addnote')) {
            return interaction.reply({
                content: '❌ You do not have permission to use this command.',
                flags: MessageFlags.Ephemeral
            });
        }

        const user = interaction.options.getUser('user');
        const content = interaction.options.getString('note');

        const notes = loadNotes();

        if (!Array.isArray(notes[user.id])) {
            notes[user.id] = [];
        }

        const note = {
            id: createNoteId(),
            content,
            moderatorId: interaction.user.id,
            moderatorUsername: interaction.user.username,
            timestamp: Date.now()
        };

        notes[user.id].push(note);

        saveNotes(notes);

        return interaction.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle('Note Added')
                    .setDescription('**A staff note has been added.**')
                    .addFields(
                        {
                            name: 'User',
                            value: `<@${user.id}>\n\`${user.username}\``
                        },
                        {
                            name: 'Note',
                            value: `> ${content}`
                        },
                        {
                            name: 'Note ID',
                            value: `\`${note.id}\``
                        },
                        {
                            name: 'Added By',
                            value: `<@${interaction.user.id}>`
                        }
                    )
                    .setFooter({ text: 'Moderation System' })
                    .setTimestamp()
            ]
        });
    }
};