const {
    SlashCommandBuilder,
    EmbedBuilder,
    MessageFlags
} = require('discord.js');

const fs = require('fs');
const path = require('path');

const {
    hasCommandPermission,
    canModerateTarget
} = require('./permissions.js');

const { sendActionLog } = require('./actionlogs.js');

const DATA_DIR =
    process.env.DATA_DIR ||
    path.join(__dirname, 'data');

const MARKS_FILE =
    path.join(DATA_DIR, 'marks.json');

function ensureDataDirectory() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, {
            recursive: true
        });
    }
}

function loadMarks() {
    ensureDataDirectory();

    if (!fs.existsSync(MARKS_FILE)) {
        fs.writeFileSync(
            MARKS_FILE,
            '{}',
            'utf8'
        );

        return {};
    }

    try {
        const data =
            fs.readFileSync(
                MARKS_FILE,
                'utf8'
            );

        if (!data.trim()) {
            return {};
        }

        const parsed =
            JSON.parse(data);

        return (
            typeof parsed === 'object' &&
            parsed !== null
        )
            ? parsed
            : {};

    } catch (error) {
        console.error(
            'Error loading marks:',
            error
        );

        return {};
    }
}

function saveMarks(marks) {
    ensureDataDirectory();

    const tempFile =
        `${MARKS_FILE}.tmp`;

    fs.writeFileSync(
        tempFile,
        JSON.stringify(
            marks,
            null,
            2
        ),
        'utf8'
    );

    fs.renameSync(
        tempFile,
        MARKS_FILE
    );
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('marks')
        .setDescription('Manage a user\'s marks')

        .addStringOption(option =>
            option
                .setName('action')
                .setDescription('Choose an action')
                .setRequired(true)
                .addChoices(
                    {
                        name: 'Add Marks',
                        value: 'add'
                    },
                    {
                        name: 'Remove Marks',
                        value: 'remove'
                    }
                )
        )

        .addIntegerOption(option =>
            option
                .setName('amount')
                .setDescription('Amount of marks')
                .setRequired(true)
                .setMinValue(1)
        )

        .addUserOption(option =>
            option
                .setName('username')
                .setDescription('User receiving the action')
                .setRequired(true)
        )

        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('Reason for the action')
                .setRequired(true)
        ),

    async execute(interaction) {

        // =========================
        // STAFF RANK PERMISSION
        // =========================

        if (
            !hasCommandPermission(
                interaction.member,
                'marks'
            )
        ) {
            return interaction.reply({
                content:
                    '❌ You do not have permission to use this command.',
                flags: MessageFlags.Ephemeral
            });
        }

        const action =
            interaction.options.getString(
                'action'
            );

        const amount =
            interaction.options.getInteger(
                'amount'
            );

        const user =
            interaction.options.getUser(
                'username'
            );

        const reason =
            interaction.options.getString(
                'reason'
            );

        // =========================
        // FETCH TARGET MEMBER
        // =========================

        const member =
            await interaction.guild.members
                .fetch(user.id)
                .catch(() => null);

        if (member) {

            // =========================
            // STAFF PROTECTION
            // =========================

            if (
                !canModerateTarget(
                    interaction.member,
                    member
                )
            ) {
                return interaction.reply({
                    content:
                        '❌ You cannot take moderation action against a staff member of the same or higher rank.',
                    flags: MessageFlags.Ephemeral
                });
            }
        }

        // =========================
        // LOAD MARKS
        // =========================

        const marks =
            loadMarks();

        if (
            typeof marks[user.id] !== 'number' ||
            Number.isNaN(marks[user.id])
        ) {
            marks[user.id] = 0;
        }

        const previousMarks =
            marks[user.id];

        // =========================
        // UPDATE MARKS
        // =========================

        if (action === 'add') {
            marks[user.id] += amount;
        } else {
            marks[user.id] =
                Math.max(
                    0,
                    marks[user.id] - amount
                );
        }

        const newMarks =
            marks[user.id];

        saveMarks(marks);

        const actionText =
            action === 'add'
                ? 'Add Marks'
                : 'Remove Marks';

        const amountText =
            action === 'add'
                ? `+${amount}`
                : `-${amount}`;

        // =========================
        // PUBLIC RESPONSE
        // =========================

        const embed =
            new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle('Marks Updated')
                .setDescription(
                    '**The user\'s marks have been updated.**'
                )
                .addFields(
                    {
                        name: 'User',
                        value:
                            `<@${user.id}>\n` +
                            `\`${user.username}\``,
                        inline: false
                    },
                    {
                        name: 'Action',
                        value:
                            `**${actionText}**`,
                        inline: false
                    },
                    {
                        name: 'Amount',
                        value:
                            `**${amountText} marks**`,
                        inline: false
                    },
                    {
                        name: 'Previous Marks',
                        value:
                            `\`${previousMarks}\``,
                        inline: false
                    },
                    {
                        name: 'New Marks',
                        value:
                            `**\`${newMarks}\`**`,
                        inline: false
                    },
                    {
                        name: 'Reason',
                        value:
                            `> ${reason}`,
                        inline: false
                    },
                    {
                        name: 'Moderator',
                        value:
                            `<@${interaction.user.id}>\n` +
                            `\`${interaction.user.username}\``,
                        inline: false
                    }
                )
                .setFooter({
                    text: 'Moderation System'
                })
                .setTimestamp();

        await interaction.reply({
            embeds: [embed]
        });

        // =========================
        // DM TARGET
        // =========================

        try {
            const dmEmbed =
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle('Marks Updated')
                    .setDescription(
                        '**A moderation action has been taken against your account in Legacies.**'
                    )
                    .addFields(
                        {
                            name: 'Action',
                            value:
                                `**${actionText}**`,
                            inline: false
                        },
                        {
                            name: 'Amount',
                            value:
                                `**${amountText} marks**`,
                            inline: false
                        },
                        {
                            name: 'Previous Marks',
                            value:
                                `\`${previousMarks}\``,
                            inline: false
                        },
                        {
                            name: 'New Marks',
                            value:
                                `**\`${newMarks}\`**`,
                            inline: false
                        },
                        {
                            name: 'Reason',
                            value:
                                `> ${reason}`,
                            inline: false
                        },
                        {
                            name: 'Moderator',
                            value:
                                `<@${interaction.user.id}>\n` +
                                `\`${interaction.user.username}\``,
                            inline: false
                        }
                    )
                    .setFooter({
                        text: 'Moderation System'
                    })
                    .setTimestamp();

            await user.send({
                embeds: [dmEmbed]
            });

        } catch (error) {
            console.log(
                `Could not DM ${user.username}. Their DMs may be closed.`
            );
        }

        // =========================
        // ACTION LOG
        // =========================

        try {
            await sendActionLog({
                client: interaction.client,
                action: actionText,
                target: user,
                moderator: interaction.user,
                reason,
                amount,
                channel: interaction.channel,
                extra:
                    `**Previous Marks:** ${previousMarks}\n` +
                    `**New Marks:** ${newMarks}`
            });

        } catch (error) {
            console.error(
                'Mark action log error:',
                error
            );
        }
    }
};