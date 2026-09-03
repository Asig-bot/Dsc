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

const {
    sendServerAuditLog
} = require('./actionlogs.js');

const DATA_DIR =
    process.env.DATA_DIR ||
    path.join(__dirname, 'data');

const NOTES_FILE =
    path.join(DATA_DIR, 'notes.json');

function ensureData() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, {
            recursive: true
        });
    }

    if (!fs.existsSync(NOTES_FILE)) {
        fs.writeFileSync(
            NOTES_FILE,
            '{}',
            'utf8'
        );
    }
}

function loadNotes() {
    ensureData();

    try {
        const data =
            fs.readFileSync(
                NOTES_FILE,
                'utf8'
            );

        if (!data.trim()) {
            return {};
        }

        const parsed =
            JSON.parse(data);

        return parsed &&
            typeof parsed === 'object'
            ? parsed
            : {};

    } catch (error) {
        console.error(
            'Error loading notes:',
            error
        );

        return {};
    }
}

function saveNotes(notes) {
    ensureData();

    const tempFile =
        `${NOTES_FILE}.tmp`;

    fs.writeFileSync(
        tempFile,
        JSON.stringify(
            notes,
            null,
            2
        ),
        'utf8'
    );

    fs.renameSync(
        tempFile,
        NOTES_FILE
    );
}

function createNoteId() {
    return `NOTE-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)
        .toUpperCase()}`;
}

module.exports = {

    data: [
        new SlashCommandBuilder()
            .setName('notes')
            .setDescription(
                'View staff notes for a user'
            )
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription(
                        'The user'
                    )
                    .setRequired(true)
            ),

        new SlashCommandBuilder()
            .setName('addnote')
            .setDescription(
                'Add a staff note to a user'
            )
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription(
                        'The user'
                    )
                    .setRequired(true)
            )
            .addStringOption(option =>
                option
                    .setName('note')
                    .setDescription(
                        'The note to add'
                    )
                    .setRequired(true)
            ),

        new SlashCommandBuilder()
            .setName('removenote')
            .setDescription(
                'Remove a staff note from a user'
            )
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription(
                        'The user'
                    )
                    .setRequired(true)
            )
            .addStringOption(option =>
                option
                    .setName('reason')
                    .setDescription(
                        'Reason for removing the note'
                    )
                    .setRequired(true)
            )
    ],

    async execute(interaction) {

        const command =
            interaction.commandName;

        // ==========================================
        // PERMISSION
        // ==========================================

        if (
            !hasCommandPermission(
                interaction.member,
                command
            )
        ) {
            return interaction.reply({
                content:
                    '❌ You do not have permission to use this command.',
                flags:
                    MessageFlags.Ephemeral
            });
        }

        // ==========================================
        // NOTES
        // ==========================================

        if (command === 'notes') {

            const user =
                interaction.options.getUser(
                    'user'
                );

            const notes =
                loadNotes();

            const userNotes =
                Array.isArray(
                    notes[user.id]
                )
                    ? notes[user.id]
                    : [];

            if (!userNotes.length) {

                const embed =
                    new EmbedBuilder()
                        .setColor(0x355E3B)
                        .setTitle(
                            'Staff Notes'
                        )
                        .setDescription(
                            `**${user.username} has no staff notes.**`
                        )
                        .addFields({
                            name: 'User ID',
                            value:
                                `\`${user.id}\``
                        })
                        .setFooter({
                            text:
                                'Moderation System'
                        })
                        .setTimestamp();

                return interaction.reply({
                    embeds: [embed]
                });
            }

            const description =
                userNotes
                    .map((note, index) => {

                        const date =
                            note.timestamp
                                ? `<t:${Math.floor(
                                    note.timestamp / 1000
                                )}:f>`
                                : 'Unknown';

                        return [
                            `**Note #${index + 1}**`,
                            `> ${note.content}`,
                            `**Added by:** <@${note.moderatorId}>`,
                            `**Moderator ID:** \`${note.moderatorId}\``,
                            `**Date:** ${date}`,
                            `**ID:** \`${note.id}\``
                        ].join('\n');

                    })
                    .join('\n\n');

            const embed =
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle(
                        'Staff Notes'
                    )
                    .setDescription(
                        `**Notes for ${user.username}**\n\n` +
                        description.slice(
                            0,
                            4000
                        )
                    )
                    .addFields(
                        {
                            name: 'User ID',
                            value:
                                `\`${user.id}\``
                        },
                        {
                            name: 'Total Notes',
                            value:
                                `**${userNotes.length}**`
                        }
                    )
                    .setFooter({
                        text:
                            'Moderation System'
                    })
                    .setTimestamp();

            return interaction.reply({
                embeds: [embed]
            });
        }

        // ==========================================
        // ADD NOTE
        // ==========================================

        if (command === 'addnote') {

            const user =
                interaction.options.getUser(
                    'user'
                );

            const content =
                interaction.options.getString(
                    'note'
                );

            const notes =
                loadNotes();

            if (
                !Array.isArray(
                    notes[user.id]
                )
            ) {
                notes[user.id] = [];
            }

            const note = {
                id: createNoteId(),
                content,
                moderatorId:
                    interaction.user.id,
                moderatorUsername:
                    interaction.user.username,
                timestamp: Date.now()
            };

            notes[user.id].push(note);

            saveNotes(notes);

            const noteNumber =
                notes[user.id].length;

            const embed =
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle(
                        'Staff Note Added'
                    )
                    .setDescription(
                        '**A staff note has been added to this user.**'
                    )
                    .addFields(
                        {
                            name: 'User',
                            value:
                                `<@${user.id}>\n` +
                                `\`${user.username}\``
                        },
                        {
                            name: 'User ID',
                            value:
                                `\`${user.id}\``
                        },
                        {
                            name: 'Note',
                            value:
                                `> ${content.slice(
                                    0,
                                    1000
                                )}`
                        },
                        {
                            name: 'Note ID',
                            value:
                                `\`${note.id}\``
                        },
                        {
                            name: 'Note Number',
                            value:
                                `**#${noteNumber}**`
                        },
                        {
                            name: 'Moderator',
                            value:
                                `<@${interaction.user.id}>\n` +
                                `\`${interaction.user.username}\``
                        },
                        {
                            name: 'Moderator ID',
                            value:
                                `\`${interaction.user.id}\``
                        }
                    )
                    .setFooter({
                        text:
                            'Moderation System'
                    })
                    .setTimestamp();

            await interaction.reply({
                embeds: [embed]
            });

            try {

                await sendServerAuditLog({
                    client:
                        interaction.client,
                    action:
                        'Add Note',
                    target:
                        user,
                    moderator:
                        interaction.user,
                    reason:
                        content,
                    extra:
                        `**Note ID:** ${note.id}\n` +
                        `**Note Number:** ${noteNumber}\n` +
                        `**Total Notes:** ${notes[user.id].length}`
                });

            } catch (error) {

                console.error(
                    'Add note audit error:',
                    error
                );
            }

            return;
        }
                // ==========================================
        // REMOVE NOTE
        // ==========================================

        if (command === 'removenote') {

            const user =
                interaction.options.getUser(
                    'user'
                );

            const reason =
                interaction.options.getString(
                    'reason'
                );

            const notes =
                loadNotes();

            const userNotes =
                Array.isArray(
                    notes[user.id]
                )
                    ? notes[user.id]
                    : [];

            if (!userNotes.length) {

                return interaction.reply({
                    content:
                        `❌ **${user.username} has no staff notes to remove.**`,
                    flags:
                        MessageFlags.Ephemeral
                });
            }

            const options =
                userNotes
                    .slice(0, 25)
                    .map((note, index) => {

                        let description =
                            note.content ||
                            'No note content';

                        if (
                            description.length >
                            100
                        ) {
                            description =
                                `${description.slice(
                                    0,
                                    97
                                )}...`;
                        }

                        return {
                            label:
                                `Note #${index + 1}`,
                            description,
                            value:
                                note.id
                        };
                    });

            const select =
                new StringSelectMenuBuilder()
                    .setCustomId(
                        `removenote_${interaction.id}`
                    )
                    .setPlaceholder(
                        'Select the note to remove'
                    )
                    .addOptions(
                        options
                    );

            const row =
                new ActionRowBuilder()
                    .addComponents(
                        select
                    );

            const selectEmbed =
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle(
                        'Remove Staff Note'
                    )
                    .setDescription(
                        `**Select the note you want to remove from ${user.username}.**\n\n` +
                        `**Removal Reason**\n> ${reason}`
                    )
                    .addFields({
                        name: 'User ID',
                        value:
                            `\`${user.id}\``
                    })
                    .setFooter({
                        text:
                            'Only you can see this menu.'
                    })
                    .setTimestamp();

            await interaction.reply({
                embeds: [
                    selectEmbed
                ],
                components: [
                    row
                ],
                flags:
                    MessageFlags.Ephemeral
            });

            let response;

            try {

                response =
                    await interaction.fetchReply();

                const collector =
                    response.createMessageComponentCollector({
                        componentType:
                            ComponentType.StringSelect,
                        time:
                            60000,
                        max:
                            1,
                        filter:
                            component =>
                                component.user.id ===
                                    interaction.user.id &&
                                component.customId ===
                                    `removenote_${interaction.id}`
                    });

                collector.on(
                    'collect',
                    async component => {

                        try {

                            const noteId =
                                component.values[0];

                            const latestNotes =
                                loadNotes();

                            const latestUserNotes =
                                Array.isArray(
                                    latestNotes[user.id]
                                )
                                    ? latestNotes[user.id]
                                    : [];

                            const noteIndex =
                                latestUserNotes.findIndex(
                                    note =>
                                        note.id ===
                                        noteId
                                );

                            if (
                                noteIndex === -1
                            ) {

                                await component.update({
                                    content:
                                        '**That note no longer exists.**',
                                    embeds: [],
                                    components: []
                                });

                                return;
                            }

                            const removedNote =
                                latestUserNotes[
                                    noteIndex
                                ];

                            const previousCount =
                                latestUserNotes.length;

                            latestUserNotes.splice(
                                noteIndex,
                                1
                            );

                            latestNotes[user.id] =
                                latestUserNotes;

                            saveNotes(
                                latestNotes
                            );

                            const newCount =
                                latestUserNotes.length;

                            await component.update({
                                content:
                                    '**Note selected. Processing...**',
                                embeds: [],
                                components: []
                            });

                            // ==================================
                            // PUBLIC RESULT
                            // ==================================

                            const publicEmbed =
                                new EmbedBuilder()
                                    .setColor(
                                        0x355E3B
                                    )
                                    .setTitle(
                                        'Staff Note Removed'
                                    )
                                    .setDescription(
                                        '**A staff note has been removed from this user.**'
                                    )
                                    .addFields(
                                        {
                                            name:
                                                'User',
                                            value:
                                                `<@${user.id}>\n` +
                                                `\`${user.username}\``
                                        },
                                        {
                                            name:
                                                'User ID',
                                            value:
                                                `\`${user.id}\``
                                        },
                                        {
                                            name:
                                                'Note Removed',
                                            value:
                                                `\`${removedNote.id}\``
                                        },
                                        {
                                            name:
                                                'Original Note',
                                            value:
                                                `> ${String(
                                                    removedNote.content
                                                ).slice(
                                                    0,
                                                    1000
                                                )}`
                                        },
                                        {
                                            name:
                                                'Previous Notes',
                                            value:
                                                `**${previousCount}**`
                                        },
                                        {
                                            name:
                                                'Current Notes',
                                            value:
                                                `**${newCount}**`
                                        },
                                        {
                                            name:
                                                'Removal Reason',
                                            value:
                                                `> ${reason}`
                                        },
                                        {
                                            name:
                                                'Moderator',
                                            value:
                                                `<@${interaction.user.id}>\n` +
                                                `\`${interaction.user.username}\``
                                        },
                                        {
                                            name:
                                                'Moderator ID',
                                            value:
                                                `\`${interaction.user.id}\``
                                        }
                                    )
                                    .setFooter({
                                        text:
                                            'Moderation System'
                                    })
                                    .setTimestamp();

                            await interaction.channel.send({
                                embeds: [
                                    publicEmbed
                                ]
                            });

                            // ==================================
                            // AUDIT
                            // ==================================

                            try {

                                await sendServerAuditLog({
                                    client:
                                        interaction.client,
                                    action:
                                        'Remove Note',
                                    target:
                                        user,
                                    moderator:
                                        interaction.user,
                                    reason,
                                    extra:
                                        `**Removed Note:** ${removedNote.id}\n` +
                                        `**Original Note:** ${removedNote.content}\n` +
                                        `**Previous Notes:** ${previousCount}\n` +
                                        `**Current Notes:** ${newCount}`
                                });

                            } catch (error) {

                                console.error(
                                    'Remove note audit error:',
                                    error
                                );
                            }

                        } catch (error) {

                            console.error(
                                'Remove note error:',
                                error
                            );

                            try {

                                await component.update({
                                    content:
                                        '**Something went wrong while removing that note.**',
                                    embeds: [],
                                    components: []
                                });

                            } catch {}
                        }
                    }
                );

                collector.on(
                    'end',
                    async collected => {

                        if (
                            collected.size ===
                            0
                        ) {

                            try {

                                await interaction.editReply({
                                    content:
                                        '**Note selection expired. Run `/removenote` again.**',
                                    embeds: [],
                                    components: []
                                });

                            } catch {}
                        }
                    }
                );

            } catch (error) {

                console.error(
                    'Remove note collector error:',
                    error
                );

                try {

                    await interaction.editReply({
                        content:
                            '**The note selection could not be opened. Please try again.**',
                        embeds: [],
                        components: []
                    });

                } catch {}
            }

            return;
        }
    }
};