const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const fs = require('fs');

const MARKS_FILE = '/app/data/marks.json';

function getMarks(userId) {
    if (!fs.existsSync(MARKS_FILE)) {
        fs.writeFileSync(MARKS_FILE, '{}');
    }

    const marks = JSON.parse(fs.readFileSync(MARKS_FILE, 'utf8'));

    return marks[userId] || 0;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('profile')
        .setDescription('View your profile'),

    async execute(interaction) {
        const marks = getMarks(interaction.user.id);

        const embed = new EmbedBuilder()
            .setColor(0x355E3B)
            .setTitle(`${interaction.user.username}'s Profile`)
            .setThumbnail(
                interaction.user.displayAvatarURL({ dynamic: true })
            )
            .addFields(
                {
                    name: 'Discord Username',
                    value: `<@${interaction.user.id}>`,
                    inline: false
                },
                {
                    name: 'Marks',
                    value: `**${marks}**`,
                    inline: false
                }
            )
            .setTimestamp();

        await interaction.reply({
            embeds: [embed]
        });
    }
};
