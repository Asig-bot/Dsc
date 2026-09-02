const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const fs = require('fs');

const MARKS_FILE = '/app/data/marks.json';

function loadMarks() {
    if (!fs.existsSync(MARKS_FILE)) {
        fs.writeFileSync(MARKS_FILE, '{}');
    }

    return JSON.parse(fs.readFileSync(MARKS_FILE, 'utf8'));
}

function saveMarks(marks) {
    fs.writeFileSync(MARKS_FILE, JSON.stringify(marks, null, 2));
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('marks')
        .setDescription('Add or remove marks from a user')

        .addStringOption(option =>
            option
                .setName('action')
                .setDescription('Add or remove marks')
                .setRequired(true)
                .addChoices(
                    { name: 'Add Marks', value: 'add' },
                    { name: 'Remove Marks', value: 'remove' }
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
                .setDescription('The Discord user')
                .setRequired(true)
        )

        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('Reason for the marks')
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

        if (action === 'add') {
            marks[user.id] += amount;
        } else {
            marks[user.id] = Math.max(0, marks[user.id] - amount);
        }

        saveMarks(marks);

        const embed = new EmbedBuilder()
            .setColor(0x355E3B)
            .setTitle('Marks Updated')
            .addFields(
                {
                    name: 'User',
                    value: `<@${user.id}>`,
                    inline: false
                },
                {
                    name: 'Action',
                    value: action === 'add' ? 'Add Marks' : 'Remove Marks',
                    inline: false
                },
                {
                    name: 'Amount',
                    value: `${amount}`,
                    inline: false
                },
                {
                    name: 'Total Marks',
                    value: `${marks[user.id]}`,
                    inline: false
                },
                {
                    name: 'Reason',
                    value: reason,
                    inline: false
                },
                {
                    name: 'Issued By',
                    value: `<@${interaction.user.id}>`,
                    inline: false
                }
            )
            .setTimestamp();

        await interaction.reply({
            embeds: [embed]
        });
    }
};
