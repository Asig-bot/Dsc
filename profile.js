const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('profile')
        .setDescription('View your profile'),

    async execute(interaction) {
        const embed = new EmbedBuilder()
            .setColor(0x800000)
            .setTitle(`${interaction.user.username}'s Profile`)
            .addFields(
                {
                    name: 'Discord Username',
                    value: `<@${interaction.user.id}>`,
                    inline: false
                },
                {
                    name: 'Marks',
                    value: '0',
                    inline: false
                }
            )
            .setThumbnail(
                interaction.user.displayAvatarURL({ dynamic: true })
            )
            .setTimestamp();

        await interaction.reply({
            embeds: [embed]
        });
    }
};