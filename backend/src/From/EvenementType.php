<?php

namespace App\Form;

use App\Document\Evenement;
use Symfony\Component\Form\AbstractType;
use Symfony\Component\Form\Extension\Core\Type\ChoiceType;
use Symfony\Component\Form\Extension\Core\Type\DateTimeType;
use Symfony\Component\Form\Extension\Core\Type\IntegerType;
use Symfony\Component\Form\Extension\Core\Type\NumberType;
use Symfony\Component\Form\Extension\Core\Type\TextareaType;
use Symfony\Component\Form\Extension\Core\Type\TextType;
use Symfony\Component\Form\Extension\Core\Type\UrlType;
use Symfony\Component\Form\FormBuilderInterface;
use Symfony\Component\OptionsResolver\OptionsResolver;
use Symfony\Component\Validator\Constraints\Callback;
use Symfony\Component\Validator\Constraints\Choice;
use Symfony\Component\Validator\Constraints\Count;
use Symfony\Component\Validator\Constraints\GreaterThan;
use Symfony\Component\Validator\Constraints\NotBlank;
use Symfony\Component\Validator\Constraints\NotNull;
use Symfony\Component\Validator\Constraints\Positive;
use Symfony\Component\Validator\Constraints\PositiveOrZero;
use Symfony\Component\Validator\Constraints\Url;
use Symfony\Component\Validator\Context\ExecutionContextInterface;

class EvenementType extends AbstractType
{
    public function buildForm(FormBuilderInterface $builder, array $options): void
    {
        $builder
            ->add('titre', TextType::class, [
                'label' => 'Titre',
                'empty_data' => '',
                'constraints' => [new NotBlank(message: 'Le titre est obligatoire.')],
            ])
            ->add('typeEvenement', ChoiceType::class, [
                'label' => "Type d'évènement",
                'choices' => [
                    'Congrès' => Evenement::TYPE_CONGRES,
                    'Conférence' => Evenement::TYPE_CONFERENCE,
                    'Séminaire' => Evenement::TYPE_SEMINAIRE,
                ],
                'placeholder' => 'Choisir un type',
                'constraints' => [
                    new NotBlank(message: "Le type d'évènement est obligatoire."),
                    new Choice(
                        choices: Evenement::TYPES,
                        message: "Le type d'évènement est invalide."
                    ),
                ],
            ])
            ->add('modeEvenement', ChoiceType::class, [
                'label' => "Mode d'évènement",
                'choices' => [
                    'Présentiel' => Evenement::MODE_PRESENTIEL,
                    'Online' => Evenement::MODE_ONLINE,
                    'Hybride' => Evenement::MODE_HYBRIDE,
                ],
                'placeholder' => 'Choisir un mode',
                'constraints' => [
                    new NotBlank(message: "Le mode d'évènement est obligatoire."),
                    new Choice(
                        choices: Evenement::MODES,
                        message: "Le mode d'évènement est invalide."
                    ),
                ],
            ])
            ->add('specialites', ChoiceType::class, [
                'label' => 'Spécialités / Catégories',
                'choices' => array_combine(Evenement::SPECIALITES, Evenement::SPECIALITES),
                'multiple' => true,
                'expanded' => true,
                'constraints' => [
                    new Count(min: 1, minMessage: 'Veuillez choisir au moins une spécialité.'),
                    new Choice(
                        choices: Evenement::SPECIALITES,
                        multiple: true,
                        multipleMessage: 'Une spécialité sélectionnée est invalide.'
                    ),
                ],
            ])
            ->add('publicCible', ChoiceType::class, [
                'label' => 'Public cible',
                'choices' => [
                    'Étudiants' => Evenement::PUBLIC_ETUDIANTS,
                    'Médecins' => Evenement::PUBLIC_MEDECINS,
                    'Les deux' => Evenement::PUBLIC_LES_DEUX,
                ],
                'placeholder' => 'Choisir un public cible',
                'constraints' => [
                    new NotBlank(message: 'Le public cible est obligatoire.'),
                    new Choice(
                        choices: Evenement::PUBLICS_CIBLES,
                        message: 'Le public cible est invalide.'
                    ),
                ],
            ])
            ->add('description', TextareaType::class, [
                'label' => 'Description',
                'empty_data' => '',
                'attr' => ['rows' => 5],
                'constraints' => [new NotBlank(message: 'La description est obligatoire.')],
            ])
            ->add('programme', TextareaType::class, [
                'label' => "Programme d'évènement",
                'empty_data' => '',
                'attr' => ['rows' => 5],
                'constraints' => [new NotBlank(message: 'Le programme est obligatoire.')],
            ])
            ->add('objectifs', TextareaType::class, [
                'label' => "Objectifs d'évènement",
                'empty_data' => '',
                'attr' => ['rows' => 4],
                'constraints' => [new NotBlank(message: 'Les objectifs sont obligatoires.')],
            ])
            ->add('dateDebut', DateTimeType::class, [
                'label' => 'Date et heure de début',
                'widget' => 'single_text',
                'constraints' => [new NotNull(message: 'La date de début est obligatoire.')],
            ])
            ->add('dateFin', DateTimeType::class, [
                'label' => 'Date et heure de fin',
                'widget' => 'single_text',
                'constraints' => [
                    new NotNull(message: 'La date de fin est obligatoire.'),
                    new GreaterThan(
                        propertyPath: 'parent.all[dateDebut].data',
                        message: 'La date de fin doit être postérieure à la date de début.'
                    ),
                ],
            ])
            ->add('localisation', TextType::class, [
                'label' => 'Localisation',
                'empty_data' => '',
                'required' => false,
            ])
            ->add('lienVisio', UrlType::class, [
                'label' => 'Lien de visioconférence',
                'required' => false,
                'default_protocol' => null,
                'constraints' => [new Url(message: 'Le lien de visioconférence est invalide.', protocols: ['http', 'https'])],
            ])
            ->add('nombreDeParticipant', IntegerType::class, [
                'label' => 'Nombre de participants',
                'constraints' => [
                    new NotNull(message: 'Le nombre de participants est obligatoire.'),
                    new Positive(message: 'Le nombre de participants doit être supérieur à 0.'),
                ],
            ])
            ->add('prix', NumberType::class, [
                'label' => 'Prix (DT)',
                'scale' => 2,
                'html5' => true,
                'constraints' => [
                    new NotNull(message: 'Le prix est obligatoire.'),
                    new PositiveOrZero(message: 'Le prix ne peut pas être négatif.'),
                ],
            ]);
    }

    public function configureOptions(OptionsResolver $resolver): void
    {
        $resolver->setDefaults([
            'data_class' => Evenement::class,
            'constraints' => [new Callback([self::class, 'validerLieu'])],
        ]);
    }

    public static function validerLieu(Evenement $evenement, ExecutionContextInterface $context): void
    {
        if ($evenement->getModeEvenement() !== Evenement::MODE_ONLINE && !$evenement->getLocalisation()) {
            $context->buildViolation('La localisation est obligatoire.')->atPath('localisation')->addViolation();
        }

        if ($evenement->getModeEvenement() !== Evenement::MODE_PRESENTIEL && !$evenement->getLienVisio()) {
            $context->buildViolation('Le lien de visioconférence est obligatoire.')->atPath('lienVisio')->addViolation();
        }
    }
}