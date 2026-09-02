const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.RAILWAY_ENVIRONMENT
    ? '/app/data'
    : path.join(__dirname, 'data');

const MARKS_FILE = path.join(DATA_DIR, 'marks.json');

function getMarks(userId) {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    if (!fs.existsSync(MARKS_FILE)) {
        fs.writeFileSync(MARKS_FILE, '{}');
    }

    const marks = JSON.parse(
        fs.readFileSync(MARKS_FILE, 'utf8')
    );

    return marks[userId] || 0;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('profile')
        .setDescription('View a user profile'),

    async execute(interaction) {
        const member = interaction.member;
        const user = interaction.user;

        const marks = getMarks(user.id);

        const highestRole =
            member.roles.highest.id === interaction.guild.id
                ? 'No role'
                : `<@&${member.roles.highest.id}>`;

        const embed = new EmbedBuilder()
            .setColor(0x355E3B)
            .setTitle('Profile')
            .setDescription(
                `**${user.username}'s Profile**`
            )
            .setThumbnail(
                user.displayAvatarURL({
                    dynamic: true,
                    size: 256
                })
            )
            .addFields(
                {
                    name: 'Username',
                    value: `<@${user.id}>\n\`${user.username}\``,
                    inline: false
                },
                {
                    name: 'User ID',
                    value: `\`${user.id}\``,
                    inline: false
                },
                {
                    name: 'Role',
                    value: highestRole,
                    inline: false
                },
                {
                    name: 'Marks',
                    value: `**${marks}**`,
                    inline: false
                },
                {
                    name: 'Account Created',
                    value: `<t:${Math.floor(user.createdTimestamp / 1000)}:F>`,
                    inline: false
                },
                {
                    name: 'Joined Server',
                    value: member.joinedTimestamp
                        ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:F>`
                        : 'Unknown',
                    inline: false
                }
            )
            .setFooter({
                text: 'Profile System'
            })
            .setTimestamp();

        await interaction.reply({
            embeds: [embed]
        });
    }
};
