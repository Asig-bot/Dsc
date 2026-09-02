const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { sendActionLog } = require('./actionlogs.js');

const DATA_DIR = process.env.RAILWAY_ENVIRONMENT
    ? '/app/data'
    : path.join(__dirname, 'data');

const MARKS_FILE = path.join(DATA_DIR, 'marks.json');

function loadMarks() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    if (!fs.existsSync(MARKS_FILE)) {
        fs.writeFileSync(MARKS_FILE, '{}');
    }

    return JSON.parse(fs.readFileSync(MARKS_FILE, 'utf8'));
}

function saveMarks(marks) {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    fs.writeFileSync(
        MARKS_FILE,
        JSON.stringify(marks, null, 2)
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
        const action = interaction.options.getString('action');
        const amount = interaction.options.getInteger('amount');
        const user = interaction.options.getUser('username');
        const reason = interaction.options.getString('reason');

        const marks = loadMarks();

        if (!marks[user.id]) {
            marks[user.id] = 0;
        }

        const previousMarks = marks[user.id];

        if (action === 'add') {
            marks[user.id] += amount;
        } else {
            marks[user.id] = Math.max(
                0,
                marks[user.id] - amount
            );
        }

        const newMarks = marks[user.id];

        saveMarks(marks);

        const actionText = action === 'add'
            ? 'Add Marks'
            : 'Remove Marks';

        const amountText = action === 'add'
            ? `+${amount}`
            : `-${amount}`;

        // Public response
        const embed = new EmbedBuilder()
            .setColor(0x355E3B)
            .setTitle('Marks Updated')
            .setDescription(`**${actionText}**`)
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
                    value: `**${actionText}**`,
                    inline: false
                },
                {
                    name: 'Amount',
                    value: `**${amountText} marks**`,
                    inline: false
                },
                {
                    name: 'Marks',
                    value:
                        `\`${previousMarks}\` → ` +
                        `**\`${newMarks}\`**`,
                    inline: false
                },
                {
                    name: 'Reason',
                    value: `> ${reason}`,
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

        // DM the affected user
        try {
            const dmEmbed = new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle('Marks Updated')
                .setDescription(
                    `A moderation action has been taken against your account in **${interaction.guild.name}**.`
                )
                .addFields(
                    {
                        name: 'Action',
                        value: `**${actionText}**`,
                        inline: false
                    },
                    {
                        name: 'Amount',
                        value: `**${amountText} marks**`,
                        inline: false
                    },
                    {
                        name: 'Previous Marks',
                        value: `\`${previousMarks}\``,
                        inline: false
                    },
                    {
                        name: 'New Marks',
                        value: `**\`${newMarks}\`**`,
                        inline: false
                    },
                    {
                        name: 'Reason',
                        value: `> ${reason}`,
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

        // Send moderation log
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
    }
};
