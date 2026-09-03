const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ComponentType,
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

module.exports = {
    data: new SlashCommandBuilder()
        .setName('removenote')
        .setDescription('Remove a staff note from a user')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user')
                .setRequired(true)
        ),

    async execute(interaction) {
        if (!hasCommandPermission(interaction.member, 'removenote')) {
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
                content: `❌ **${user.username} has no notes to remove.**`,
                flags: MessageFlags.Ephemeral
            });
        }

        const options = userNotes
            .slice(0, 25)
            .map((note, index) => ({
                label: `Note #${index + 1}`,
                description: note.content.slice(0, 100),
                value: note.id
            }));

        const menu = new StringSelectMenuBuilder()
            .setCustomId(`removenote_${interaction.id}`)
            .setPlaceholder('Select a note to remove')
            .addOptions(options);

        const row = new ActionRowBuilder()
            .addComponents(menu);

        await interaction.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle('Remove Staff Note')
                    .setDescription(
                        `**Select the note you want to remove from ${user.username}.**`
                    )
                    .setFooter({
                        text: 'Only you can see this menu.'
                    })
                    .setTimestamp()
            ],
            components: [row],
            flags: MessageFlags.Ephemeral
        });

        const response = await interaction.fetchReply();

        const collector = response.createMessageComponentCollector({
            componentType: ComponentType.StringSelect,
            time: 60000,
            max: 1,
            filter: component =>
                component.user.id === interaction.user.id &&
                component.customId === `removenote_${interaction.id}`
        });

        collector.on('collect', async component => {
            try {
                const noteId = component.values[0];

                const latestNotes = loadNotes();

                const latestUserNotes =
                    Array.isArray(latestNotes[user.id])
                        ? latestNotes[user.id]
                        : [];

                const index = latestUserNotes.findIndex(
                    note => note.id === noteId
                );

                if (index === -1) {
                    return component.update({
                        content: '❌ That note no longer exists.',
                        embeds: [],
                        components: []
                    });
                }

                const removedNote = latestUserNotes[index];

                latestUserNotes.splice(index, 1);
                latestNotes[user.id] = latestUserNotes;

                saveNotes(latestNotes);

                await component.update({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x355E3B)
                            .setTitle('Note Removed')
                            .setDescription(
                                '**The staff note has been removed successfully.**'
                            )
                            .addFields(
                                {
                                    name: 'User',
                                    value:
                                        `<@${user.id}>\n` +
                                        `\`${user.username}\``
                                },
                                {
                                    name: 'Removed Note',
                                    value: `> ${removedNote.content}`
                                },
                                {
                                    name: 'Note ID',
                                    value: `\`${removedNote.id}\``
                                },
                                {
                                    name: 'Removed By',
                                    value: `<@${interaction.user.id}>`
                                }
                            )
                            .setFooter({
                                text: 'Moderation System'
                            })
                            .setTimestamp()
                    ],
                    components: []
                });

            } catch (error) {
                console.error('Remove note error:', error);

                try {
                    await component.update({
                        content: '❌ Something went wrong while removing the note.',
                        embeds: [],
                        components: []
                    });
                } catch {}
            }
        });

        collector.on('end', async collected => {
            if (collected.size === 0) {
                try {
                    await interaction.editReply({
                        content: '❌ Note selection expired. Run `/removenote` again.',
                        embeds: [],
                        components: []
                    });
                } catch {}
            }
        });
    }
};