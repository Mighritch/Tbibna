<?php

namespace App\Form;

use App\Document\Activite;
use Symfony\Component\Form\AbstractType;
use Symfony\Component\Form\Extension\Core\Type\ChoiceType;
use Symfony\Component\Form\Extension\Core\Type\DateTimeType;
use Symfony\Component\Form\Extension\Core\Type\IntegerType;
use Symfony\Component\Form\Extension\Core\Type\NumberType;
use Symfony\Component\Form\Extension\Core\Type\TextareaType;
use Symfony\Component\Form\Extension\Core\Type\TextType;
use Symfony\Component\Form\FormBuilderInterface;
use Symfony\Component\OptionsResolver\OptionsResolver;

class ActiviteType extends AbstractType
{
    public function buildForm(FormBuilderInterface $builder, array $options): void
    {
        $builder
            ->add('titre', TextType::class, [
                'label' => 'Titre',
                'attr' => ['placeholder' => 'Ex : Exercice de respiration'],
            ])
            ->add('description', TextareaType::class, [
                'label' => 'Description',
                'attr' => ['rows' => 4],
            ])
            ->add('objectifs', TextareaType::class, [
                'label' => 'Objectifs',
                'attr' => ['rows' => 3],
            ])
            ->add('instructions', TextareaType::class, [
                'label' => 'Instructions',
                'attr' => ['rows' => 6],
            ])
            ->add('categorie', ChoiceType::class, [
                'label' => 'Catégorie',
                'choices' => Activite::CATEGORIES,
                'placeholder' => 'Choisir une catégorie',
            ])
            ->add('langue', ChoiceType::class, [
                'label' => 'Langue',
                'choices' => Activite::LANGUES,
                'placeholder' => 'Choisir une langue',
            ])
            ->add('difficulte', ChoiceType::class, [
                'label' => 'Difficulté',
                'choices' => Activite::DIFFICULTES,
                'placeholder' => 'Choisir une difficulté',
            ])
            ->add('mode', ChoiceType::class, [
                'label' => 'Mode d\'activité',
                'choices' => Activite::MODES,
            ])
            ->add('localisation', TextType::class, [
                'label' => 'Localisation (présentiel / hybride)',
                'required' => false,
                'attr' => ['placeholder' => 'Ex : Faculté de médecine de Sousse, salle 3', 'maxlength' => 255],
            ])
            ->add('duree', IntegerType::class, [
                'label' => 'Durée (en minutes)',
                'attr' => ['min' => 1],
            ])
            ->add('note', NumberType::class, [
                'label' => 'Note / Barème (/20)',
                'required' => false,
                'attr' => ['min' => 0, 'max' => 20, 'step' => 0.5],
            ])
            ->add('maxParticipants', IntegerType::class, [
                'label' => 'Nombre maximum de participants',
                'required' => false,
                'attr' => ['min' => 1],
            ])
            ->add('prix', NumberType::class, [
                'label' => 'Prix (DT)',
                'attr' => ['min' => 0, 'step' => 0.5],
            ])
            ->add('dateLimiteDepot', DateTimeType::class, [
                'label' => 'Date limite de dépôt',
                'widget' => 'single_text',
                'input' => 'datetime_immutable',
                'required' => false,
            ]);
    }

    public function configureOptions(OptionsResolver $resolver): void
    {
        $resolver->setDefaults([
            'data_class' => Activite::class,
        ]);
    }
}