const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

const INACTIVITY_CHANNEL_ID = '1545029046373453885';
const HIATUS_ROLE_NAME = '[-] Hiatus Notice';

const data = new SlashCommandBuilder()
    .setName('inactivity')
    .setDescription('Request an inactivity notice.')
    .addIntegerOption(option =>
        option
            .setName('days')
            .setDescription('How many days you will be inactive. Maximum 20.')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(20)
    )
    .addStringOption(option =>
        option
            .setName('reason')
            .setDescription('Reason for your inactivity.')
            .setRequired(true)
            .setMaxLength(1000)
    );

async function execute(interaction) {
    try {
        const days = interaction.options.getInteger('days');
        const reason = interaction.options.getString('reason');

        const channel =
            await interaction.guild.channels.fetch(
                INACTIVITY_CHANNEL_ID
            );

        if (!channel) {
            return interaction.reply({
                content: 'The inactivity request channel could not be found.',
                ephemeral: true
            });
        }

        const start = new Date();
        const end = new Date(
            start.getTime() + days * 24 * 60 * 60 * 1000
        );

        const embed = new EmbedBuilder()
            .setColor(0x355E3B)
            .setTitle('Inactivity Request')
            .setDescription(
                `<@${interaction.user.id}> has requested an inactivity notice.`
            )
            .addFields(
                {
                    name: 'User',
                    value:
                        `<@${interaction.user.id}>\n` +
                        `\`${interaction.user.username}\`\n` +
                        `\`${interaction.user.id}\``,
                    inline: false
                },
                {
                    name: 'Reason',
                    value: `> ${reason}`,
                    inline: false
                },
                {
                    name: 'From',
                    value: `<t:${Math.floor(start.getTime() / 1000)}:F>`,
                    inline: true
                },
                {
                    name: 'Until',
                    value: `<t:${Math.floor(end.getTime() / 1000)}:F>`,
                    inline: true
                },
                {
                    name: 'Duration',
                    value: `${days} day${days === 1 ? '' : 's'}`,
                    inline: true
                }
            )
            .setFooter({
                text: 'Inactivity Requests'
            })
            .setTimestamp();

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId(
                        `inactivity_accept_${interaction.user.id}_${Date.now()}`
                    )
                    .setLabel('Accept')
                    .setStyle(ButtonStyle.Success),

                new ButtonBuilder()
                    .setCustomId(
                        `inactivity_deny_${interaction.user.id}_${Date.now()}`
                    )
                    .setLabel('Deny')
                    .setStyle(ButtonStyle.Danger)
            );

        const requestMessage = await channel.send({
            embeds: [embed],
            components: [row]
        });

        await interaction.reply({
            content:
                `Your inactivity request has been submitted for review.\n` +
                `Duration: **${days} day${days === 1 ? '' : 's'}**`,
            ephemeral: true
        });

        return requestMessage;
    } catch (error) {
        console.error('Inactivity command error:', error);

        if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({
                content: 'There was an error submitting your inactivity request.',
                ephemeral: true
            });
        }
    }
}

async function handleButton(interaction) {
    try {
        const parts = interaction.customId.split('_');

        if (parts.length < 4) {
            return;
        }

        const action = parts[1];
        const userId = parts[2];

        const member =
            await interaction.guild.members.fetch(
                userId
            ).catch(() => null);

        if (!member) {
            return interaction.reply({
                content: 'The requested member could not be found.',
                ephemeral: true
            });
        }

        if (action === 'accept') {
            const role =
                interaction.guild.roles.cache.find(
                    r => r.name === HIATUS_ROLE_NAME
                );

            if (!role) {
                return interaction.reply({
                    content:
                        `The role \`${HIATUS_ROLE_NAME}\` could not be found.`,
                    ephemeral: true
                });
            }

            await member.roles.add(
                role,
                `Inactivity request approved by ${interaction.user.tag}`
            );

            const acceptedEmbed = EmbedBuilder.from(
                interaction.message.embeds[0]
            )
                .setColor(0x2ecc71)
                .setTitle('Inactivity Request - Accepted')
                .addFields({
                    name: 'Decision',
                    value:
                        `Accepted by <@${interaction.user.id}>`,
                    inline: false
                });

            await interaction.message.edit({
                embeds: [acceptedEmbed],
                components: []
            });

            try {
                await member.send({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0x2ecc71)
                            .setTitle('Inactivity Request Accepted')
                            .setDescription(
                                'Your inactivity request has been accepted.'
                            )
                            .addFields({
                                name: 'Approved By',
                                value: `<@${interaction.user.id}>`,
                                inline: false
                            })
                            .setTimestamp()
                    ]
                });
            } catch {
                console.log(
                    `Could not DM ${member.user.tag} about inactivity approval.`
                );
            }

            return interaction.reply({
                content:
                    `Inactivity request for ${member.user.tag} has been accepted.`,
                ephemeral: true
            });
        }

        if (action === 'deny') {
            const deniedEmbed = EmbedBuilder.from(
                interaction.message.embeds[0]
            )
                .setColor(0xe74c3c)
                .setTitle('Inactivity Request - Denied')
                .addFields({
                    name: 'Decision',
                    value:
                        `Denied by <@${interaction.user.id}>`,
                    inline: false
                });

            await interaction.message.edit({
                embeds: [deniedEmbed],
                components: []
            });

            try {
                await member.send({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(0xe74c3c)
                            .setTitle('Inactivity Request Denied')
                            .setDescription(
                                'Your inactivity request has been denied.'
                            )
                            .addFields({
                                name: 'Denied By',
                                value: `<@${interaction.user.id}>`,
                                inline: false
                            })
                            .setTimestamp()
                    ]
                });
            } catch {
                console.log(
                    `Could not DM ${member.user.tag} about inactivity denial.`
                );
            }

            return interaction.reply({
                content:
                    `Inactivity request for ${member.user.tag} has been denied.`,
                ephemeral: true
            });
        }
    } catch (error) {
        console.error(
            'Inactivity button error:',
            error
        );

        if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({
                content:
                    'There was an error processing this inactivity request.',
                ephemeral: true
            });
        }
    }
}

module.exports = {
    data,
    execute,
    handleButton
};