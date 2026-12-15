% Author: Pasha van Bijlert (pasha.vanbijlert@naturalis.nl).
% Any errors in this current script are the responsibility of Pasha van
% Bijlert.
% This script is a very heavily modified version of the "example2DWalking.m"
% script which is included with OpenSim Moco. That script was originally written by Bryan Umberger, 
% based on a .cpp example written by Antoine Falisse.
% For help with the Moco / OpenSim api, we refer you to the Moco forums:
% https://simtk.org/plugins/phpBB/indexPhpbb.php?group_id=1815&pluginname=phpBB
% The current script is based on the code example provided as supplementary materials to the paper
% Muscle-controlled physics simulations of the emu (a large running bird) resolve the grounded running paradox,
% by van Bijlert et al. (2024), currently out as pre-print: https://www.biorxiv.org/content/10.1101/2024.01.17.575928v1
% Those scripts were extended and modified to work for quadrupedal models for the current paper 
% "Muscle-driven predictive simulations of quadrupedal locomotion in the horse" (van Bijlert et al. 2024).
% If these scripts are helpful to you, please consider citing the above papers.
tic
% Load the Moco libraries
import org.opensim.modeling.*;

parent_dir = fileparts(pwd);   

%% Where are the previously converged solutions that we load as an initial guess?


IG_directory = '/converged walks used for initial guesses/'; %the directory that contains solutions we use as an initial guess
%% Where do we want to output the simulations?
target_output_directory = '/17D50M example output/'; %Subdirectory that will contain the output files

if ~exist([pwd target_output_directory], 'dir')  %if the output directory does not exist, create it
    mkdir([pwd target_output_directory])
end

%% Where is the desired model?

model_dir = [fileparts(parent_dir) '/Models/'];  %model dir is two directories up
modelname = 'Equus_ferus_caballus_19D50M_ICB_v1'; %we load the 19D50M model and then immobilize the MTP joints


vmax= 6.6;  %desired v_max of all the muscles, in L0/s  
TC_exponent = 0.125;  %exponent for time constant scaling. See manuscript.



solutions = {'13D24MHorse_loadsol1_impMBDA_impTenDyn_overhaulv12nolig_1.25';  %a list of solution names you want to load as the initial guess
    '11D28MHorse_QR6_expMBDA_rigidtend_overhaulv14_halfstride_vmax1.79_TC0.125_fat_0.5_3disp_1.25';
    '11D28MHorse_QR6_expMBDA_rigidtend_overhaulv14_halfstride_vmax1.79_TC0.125_fat_0.55_3disp_1.25';
    '11D28MHorse_QR6_expMBDA_rigidtend_overhaulv14_halfstride_vmax1.79_TC0.125_fatMCOT_0.45_1disp_fliplrfore_1.25';
    '17D50MHorse_loadsol5_impMBDA_impTenDyn_HiScShx2_fullcomp_halfstride_vmax2_TC0.125_MCOTonlybasalrate_HiScShx2_1.25'};

for sol = 1  %so we load the first solution
for cost_func = 1   %what type of cost function do you want to use?
    
    if cost_func == 1;
        costtype = 'MCOTonly_';
    elseif cost_func == 2;
        costtype = 'fatigueMCOT';
    elseif cost_func == 3;
        costtype = 'fatigueonly';
    end
    
for m = 4 %Optimization modes, m==1 is expMBDA_rigidtend, etc.

    modes = {'expMBDA_rigidtend_';'impMBDA_rigidtend_';'expMBDA_impTenDyn_';'impMBDA_impTenDyn_'};

for u= 1  %we increase the target speed in steps of 0.5. E.g., change this to 1:5 if you want to sequentially simulate speeds between 1.25 - 3.25 m/s

vel_desired= 0.75 + 0.5*u

if u == 1 %at target speeds above 1.25 m/s, we set dissipation to 0.1
    dissipation = 1;
else
    dissipation =0.1;
end


%% load the model
model = Model([model_dir modelname '.osim']);

type = ['sol' num2str(sol) '_' modes{m} 'halfstride_vmax' num2str(vmax) '_TC' num2str(TC_exponent) '_' costtype num2str(dissipation) 'disp_']


%% Immobilize joints
joints_to_immobilize = {'MTP'};  %we load the 19D50M model and then immobilize the MTP joints



for j = 1:length(joints_to_immobilize)

    ModelFactory.replaceJointWithWeldJoint(model,[joints_to_immobilize{j} '_r'])
    ModelFactory.replaceJointWithWeldJoint(model,[joints_to_immobilize{j} '_l'])

end

model.finalizeConnections;
%% Remove muscles

muscles_to_removex2 = {}; %

for mm = 1 :length(muscles_to_removex2)
    muscle_name = [muscles_to_removex2{mm} '_r'];
    
    for f = 1:model.getForceSet.getSize()
    forcesetnames{f} = model.getForceSet.get(f-1).getName.char;
    end

    model.updForceSet.remove(find(strcmp(muscle_name,forcesetnames)) -1); %remove -1 because OpenSim starts counting at 0
    model.updForceSet.remove(find(strcmp(muscle_name,forcesetnames)) -2); %remove -2 for left side

end
model.finalizeConnections;
%% add muscle damping and retune selected muscles

for f = 0:(model.getForceSet.getSize -1)

    
    if contains(model.getForceSet.get(f).getConcreteClassName.char,'DeGroote')
        DGF = DeGrooteFregly2016Muscle.safeDownCast(model.updForceSet.get(f));
        DGF.set_fiber_damping(0.01);
        
       
        TC_scale = (model.getTotalMass(model.initSystem)/70)^(TC_exponent);
        DGF.set_activation_time_constant(DGF.get_activation_time_constant*TC_scale)
        DGF.set_deactivation_time_constant(DGF.get_deactivation_time_constant*TC_scale)
        
       
        DGF.setMaxContractionVelocity(vmax)
          
    end
    
end
model.finalizeConnections;


%% Low contact force dissipation

for ffff = 0:(model.getForceSet.getSize -1)
    force = model.updForceSet.get(ffff);
    name = model.getForceSet.get(ffff).getName.toCharArray';
    
    if (contains(name,'fore')|contains(name,'hind'))
        name;
        force = SmoothSphereHalfSpaceForce.safeDownCast(force);
        force.set_dissipation(dissipation)


    end
    
    model.finalizeConnections()
end


%% add limit forces

% coordinate_names = {'elbow_angle'};
% limits = [45 -10]; %upper angle lower angle in degrees
% 
% damping_factor = 1; %??
% transition_range = 10;% in degress
% 
% for clf = 1:length(coordinate_names)
%     
%     clf_r = CoordinateLimitForce([coordinate_names{clf} '_r'],4,limits(clf,1),4,limits(clf,2),damping_factor,transition_range,0);
%     clf_l = CoordinateLimitForce([coordinate_names{clf} '_l'],4,limits(clf,1),4,limits(clf,2),damping_factor,transition_range,0);
%     
%     model.addForce(clf_r);
%     model.addForce(clf_l);
% 
% end

model.finalizeConnections();



% end

%% Define the optimal control problem
% ==================================
study = MocoStudy();
study.setName('gaitPrediction');

problem = study.updProblem();
%% Some details about the model
DoF = model.getCoordinateSet.getSize;

n_muscles = model.getMuscles.getSize();

modeltype = [num2str(DoF) 'D' num2str(n_muscles) 'M' 'Horse'];

%% Add metabolics
slow_twitch_ratio = 0.5;
specific_tension = 300000; 
metabolics = Bhargava2004SmoothedMuscleMetabolics();

%metabolics = Umberger2010MuscleMetabolicsProbe()
metabolics.setName('metabolic_cost');
metabolics.set_use_smoothing(true);
metabolics.set_basal_coefficient(0.65);

for mm = 1:n_muscles
    muscle = model.getMuscles.get(mm-1);
    muscle_name = muscle.getName();

    metabolics.addMuscle(muscle_name, muscle,slow_twitch_ratio,specific_tension);

end

model.addComponent(metabolics)
model.finalizeConnections

modelProcessor = ModelProcessor(model);


modelProcessor.append(ModOpTendonComplianceDynamicsModeDGF('implicit'));


if m <3
    modelProcessor.append(ModOpIgnoreTendonCompliance());
end
%modelProcessor.append(ModOpReplaceMusclesWithDeGrooteFregly2016());

% modelProcessor.append(ModOpScaleActiveFiberForceCurveWidthDGF(2));
%  modelProcessor.append(ModOpScaleMaxIsometricForce(2.5));
% 
% disp(['Force width and max ISO modops are active'])


problem.setModelProcessor(modelProcessor);



%% add metabolics
model = modelProcessor.process();


%% Goals
%% Symmetry (to permit simulating only one step)
symmetryGoal = MocoPeriodicityGoal('symmetryGoal');
problem.addGoal(symmetryGoal)

state=model.initSystem();
% model.realizeDynamics(state)

% Symmetric coordinate values (except for pelvis_tx) and speeds
for i = 1:model.getNumStateVariables()
    currentStateName = string(model.getStateVariableNames().getitem(i-1));
    if startsWith(currentStateName , '/jointset') %if it's part of the jointset
        
        if (contains(currentStateName,'_r') && ... %if it is a right joint,
                ~contains(currentStateName,'pelvis_rotation') && ...% exception for pelvis rotation which contains '_r'
                ~contains(currentStateName,'abduction') &&... %exception for abduction, which should be a negated state pair
                ~contains(currentStateName,'inversion'))  %exception for inversion, which should be a negated state pair
            pair = MocoPeriodicityGoalPair(currentStateName, ...
                           regexprep(currentStateName,'_r','_l') );
            symmetryGoal.addStatePair(pair);        %pair between right joint initial time and left joint final time
        end
        if (contains(currentStateName,'_l') && ...              %if it is a left joint,
                ~contains(currentStateName,'pelvis_list')&&...  exception for pelvis list, which contains '_l'
                ~contains(currentStateName,'abduction') &&... %exception for abduction, which should be a negated state pair
                ~contains(currentStateName,'inversion'))        %exception for inversion, which should be a negated state pair
            pair = MocoPeriodicityGoalPair(currentStateName, ...
                           regexprep(currentStateName,'_l','_r'));
            symmetryGoal.addStatePair(pair); %pair between left joint initial time and right joint final time
        end
        if (~contains(currentStateName,'_r') && ... %not a right sided joint
            ~contains(currentStateName,'_l') && ... %not a left sided joint
            ~contains(currentStateName,'pelvis_tx/value')  && ...   %not the pelvis translation
            ~contains(currentStateName,'/activation') && ...        %not anything that contains activation (this may be redundant because we're looking in the jointset)
            ~contains(currentStateName,'pelvis_rotation') && ...    %not pelvis rotation
            ~contains(currentStateName,'pelvis_list') && ...        %not pelvis list
            ~contains(currentStateName,'pelvis_tz'))                %not pelvis Tz
            symmetryGoal.addStatePair(MocoPeriodicityGoalPair(currentStateName)); %Left with pelvis tx_speed, pelvis ty val+speed, pelvis_tilt val+speed, all tails
        end
        if contains(currentStateName,'pelvis_list')
            symmetryGoal.addNegatedStatePair(MocoPeriodicityGoalPair(currentStateName)); %
        end
        if contains(currentStateName,'pelvis_rotation')
            symmetryGoal.addNegatedStatePair(MocoPeriodicityGoalPair(currentStateName));
        end
        if contains(currentStateName,'pelvis_tz')
            symmetryGoal.addNegatedStatePair(MocoPeriodicityGoalPair(currentStateName));
        end
% % %         if (contains(currentStateName,'_r') && ... %if it is a right joint,
% % %             contains(currentStateName,'inversion')) % if it is inversion
% % %             pair = MocoPeriodicityGoalPair(currentStateName, ...
% % %                            regexprep(currentStateName,'_r','_l') );
% % %             symmetryGoal.addNegatedStatePair(pair);        %pair between right joint initial time and left joint final time, value and speed
% % %         end
% % %         if (contains(currentStateName,'_l') && ... %if it is a left joint,
% % %             contains(currentStateName,'inversion')) % if it is toe inversion
% % %             pair = MocoPeriodicityGoalPair(currentStateName, ...
% % %                            regexprep(currentStateName,'_l','_r') );
% % %             symmetryGoal.addNegatedStatePair(pair);   %pair between left joint initial time and right joint final time, value and speed
% % %         end
% % %         if (contains(currentStateName,'_r') && ... %if it is a right joint,
% % %             contains(currentStateName,'abduction')) % if it is abduction
% % %             pair = MocoPeriodicityGoalPair(currentStateName, ...
% % %                            regexprep(currentStateName,'_r','_l') );
% % %             symmetryGoal.addNegatedStatePair(pair);        %pair between right joint initial time and left joint final time, value and speed
% % %         end
% % %         if (contains(currentStateName,'_l') && ... %if it is a left joint,
% % %             contains(currentStateName,'abduction')) % if it is toe abduction
% % %             pair = MocoPeriodicityGoalPair(currentStateName, ...
% % %                            regexprep(currentStateName,'_l','_r') );
% % %             symmetryGoal.addNegatedStatePair(pair);   %pair between left joint initial time and right joint final time, value and speed
% % %         end
    end
end

% Symmetric muscle activations
for i = 1:model.getNumStateVariables()
    currentStateName = string(model.getStateVariableNames().getitem(i-1));
    if endsWith(currentStateName,'/activation')
        if (contains(currentStateName,'_r') && ~contains(currentStateName,'pelvis_rotation')) %exception for rotation
            pair = MocoPeriodicityGoalPair(currentStateName, ...
                           regexprep(currentStateName,'_r','_l'));
            symmetryGoal.addStatePair(pair);
        end
        if (contains(currentStateName,'_l') && ~contains(currentStateName,'pelvis_list')) %exception for list
            pair = MocoPeriodicityGoalPair(currentStateName, ...
                           regexprep(currentStateName,'_l','_r'));
            symmetryGoal.addStatePair(pair);
        end
    end
end

% Symmetric normalized tendon force
for i = 1:model.getNumStateVariables()
    currentStateName = string(model.getStateVariableNames().getitem(i-1));
    if endsWith(currentStateName,'/normalized_tendon_force')
        if contains(currentStateName,'_r')
            pair = MocoPeriodicityGoalPair(currentStateName, ...
                           regexprep(currentStateName,'_r','_l'));
            symmetryGoal.addStatePair(pair);
        end
        if contains(currentStateName,'_l')
            pair = MocoPeriodicityGoalPair(currentStateName, ...
                           regexprep(currentStateName,'_l','_r'));
            symmetryGoal.addStatePair(pair);
        end
    end
end




%% Symmetric controls
for i = 1:model.getNumControls()
    currentControlName = string(problem.createRep().createControlInfoNames().get(i-1));
    
        if contains(currentControlName,'_r')
            pair = MocoPeriodicityGoalPair(currentControlName, ...
                           regexprep(currentControlName,'_r','_l'));
            symmetryGoal.addControlPair(pair);
        end
        if contains(currentControlName,'_l')
            pair = MocoPeriodicityGoalPair(currentControlName, ...
                           regexprep(currentControlName,'_l','_r'));
            symmetryGoal.addControlPair(pair);
        end
end




%% Prescribed average gait speed


speedGoal = MocoAverageSpeedGoal('speed');
problem.addGoal(speedGoal);
speedGoal.set_desired_average_speed(vel_desired);

%% Fatigue over distance
if contains(costtype,'fatigue')

fatigueGoal = MocoControlGoal('fatigue', 90/n_muscles);
problem.addGoal(fatigueGoal);
fatigueGoal.setExponent(3);
fatigueGoal.setDivideByDisplacement(true);
end

%% Metabolic cost goal;

if contains(costtype,'MCOT')

metGoal = MocoOutputGoal('MCOT',0.09);
problem.addGoal(metGoal);
metGoal.setOutputPath('/metabolic_cost|total_metabolic_rate');
metGoal.setDivideByDisplacement(true);
metGoal.setDivideByMass(true);

end



%% Coordinate bounds
%You can manually change these here, these get saved to the output file
%after the optimization ends

% Values
pelvis_tilt_value = [-15*pi/180, 15*pi/180];
pelvis_tx_value = [0, 5];
pelvis_ty_value = [0.95, 1.3];


SCT_angle_value = [-15*pi/180, 15*pi/180];
shoulder_angle_value = [-20*pi/180, 35*pi/180];
elbow_angle_value = [-20*pi/180, 45*pi/180];
wrist_angle_value = [-90*pi/180, 0*pi/180];

hip_flexion_value = [-25*pi/180, 45*pi/180];
knee_angle_value = [-40*pi/180, 25*pi/180];
ankle_angle_value = [-10*pi/180, 45*pi/180];

% Speeds
pelvis_tilt_speed = [-5, 5]/5 ;
pelvis_tx_speed = [vel_desired/2, 2*vel_desired];
pelvis_ty_speed = [-2, 2] /4 ;

SCT_angle_speed = [-5, 5];%+ [-5, 5];
shoulder_angle_speed = [-10, 10];%+ [-5, 5];
elbow_angle_speed = [-10, 10];
wrist_angle_speed = [-15, 15];%+ [-10, 10];


hip_flexion_speed = [-10, 10];%+ [-5, 5];
knee_angle_speed = [-10, 10];%+ [-5, 5];
ankle_angle_speed = [-15, 15];%+ [-10, 10];



problem.setTimeBounds(0, [0.1, 2]);

%problem.setStateInfo('/jointset/groundPelvis/pelvis_list/value', [-15*pi/180, 15*pi/180]);%Rx
%problem.setStateInfo('/jointset/groundPelvis/pelvis_rotation/value', [-6*pi/180, 6*pi/180]);%Ry
problem.setStateInfo('/jointset/groundPelvis/pelvis_tilt/value', pelvis_tilt_value);%Rz was -10

problem.setStateInfo('/jointset/groundPelvis/pelvis_tx/value', pelvis_tx_value);
problem.setStateInfo('/jointset/groundPelvis/pelvis_ty/value', pelvis_ty_value); %
%.setStateInfo('/jointset/groundPelvis/pelvis_tz/value', [-0.5, 0.5]);


problem.setStateInfo('/jointset/SCT_r/SCT_angle_r/value',SCT_angle_value);
problem.setStateInfo('/jointset/SCT_l/SCT_angle_l/value',SCT_angle_value);

problem.setStateInfo('/jointset/shoulder_r/shoulder_angle_r/value',shoulder_angle_value);
problem.setStateInfo('/jointset/shoulder_l/shoulder_angle_l/value',shoulder_angle_value);

problem.setStateInfo('/jointset/elbow_r/elbow_angle_r/value',elbow_angle_value);
problem.setStateInfo('/jointset/elbow_l/elbow_angle_l/value',elbow_angle_value);

problem.setStateInfo('/jointset/wrist_r/wrist_angle_r/value',wrist_angle_value);
problem.setStateInfo('/jointset/wrist_l/wrist_angle_l/value',wrist_angle_value);

problem.setStateInfo('/jointset/hip_r/hip_flexion_r/value', hip_flexion_value); %was 25 85 %was 55 & 75, then 95
problem.setStateInfo('/jointset/hip_l/hip_flexion_l/value', hip_flexion_value);

problem.setStateInfo('/jointset/knee_r/knee_angle_r/value',knee_angle_value); %was -110
problem.setStateInfo('/jointset/knee_l/knee_angle_l/value',knee_angle_value);


problem.setStateInfo('/jointset/ankle_r/ankle_angle_r/value',ankle_angle_value);
problem.setStateInfo('/jointset/ankle_l/ankle_angle_l/value',ankle_angle_value);



%% speeds

% problem.setStateInfo('/jointset/groundPelvis/pelvis_list/speed', [-1, 1]*3); %Rx
% problem.setStateInfo('/jointset/groundPelvis/pelvis_rotation/speed', [-1, 1]); %Ry
problem.setStateInfo('/jointset/groundPelvis/pelvis_tilt/speed', pelvis_tilt_speed);  %Rz

problem.setStateInfo('/jointset/groundPelvis/pelvis_tx/speed', pelvis_tx_speed);
problem.setStateInfo('/jointset/groundPelvis/pelvis_ty/speed', pelvis_ty_speed);
% problem.setStateInfo('/jointset/groundPelvis/pelvis_tz/speed', [-1, 1]);

problem.setStateInfo('/jointset/SCT_r/SCT_angle_r/speed',SCT_angle_speed);
problem.setStateInfo('/jointset/SCT_l/SCT_angle_l/speed',SCT_angle_speed);

problem.setStateInfo('/jointset/shoulder_r/shoulder_angle_r/speed',shoulder_angle_speed);
problem.setStateInfo('/jointset/shoulder_l/shoulder_angle_l/speed',shoulder_angle_speed);

problem.setStateInfo('/jointset/elbow_r/elbow_angle_r/speed',elbow_angle_speed);
problem.setStateInfo('/jointset/elbow_l/elbow_angle_l/speed',elbow_angle_speed);

problem.setStateInfo('/jointset/wrist_r/wrist_angle_r/speed',wrist_angle_speed);
problem.setStateInfo('/jointset/wrist_l/wrist_angle_l/speed',wrist_angle_speed);

problem.setStateInfo('/jointset/hip_l/hip_flexion_l/speed',hip_flexion_speed); %was 10
problem.setStateInfo('/jointset/hip_r/hip_flexion_r/speed',hip_flexion_speed);

problem.setStateInfo('/jointset/knee_r/knee_angle_r/speed',knee_angle_speed); %was 20
problem.setStateInfo('/jointset/knee_l/knee_angle_l/speed',knee_angle_speed);

problem.setStateInfo('/jointset/ankle_r/ankle_angle_r/speed',ankle_angle_speed);
problem.setStateInfo('/jointset/ankle_l/ankle_angle_l/speed',ankle_angle_speed);


%% Configure the solver
% ====================
solver = study.initCasADiSolver();
nodes = 50;
solver.set_num_mesh_intervals(nodes);
solver.set_verbosity(2);
solver.set_optim_solver('ipopt');
solver.set_optim_convergence_tolerance(1e-3);
solver.set_optim_constraint_tolerance(1e-4);
%solver.set_output_interval(250);
solver.set_optim_max_iterations(5000);
% parallel_cores= 17
% solver.set_parallel(parallel_cores);

if (m==2|m==4)
    solver.set_multibody_dynamics_mode('implicit');
    solver.set_minimize_implicit_multibody_accelerations(true);
    solver.set_implicit_multibody_accelerations_weight(0.000045 *1/DoF / vel_desired /2)
    
end

% Better conditioning of the problem by minimizing derivatives of tendon
% force
solver.set_minimize_implicit_auxiliary_derivatives(true)
solver.set_implicit_auxiliary_derivatives_weight(0.1250 * 1/n_muscles / vel_desired/5/2)



if (u == 1)
    
    %% load a previously converged initial guess

   
    guess = solver.createGuess('bounds');
    
    guess_name = solutions{sol}
    traj = MocoTrajectory([pwd IG_directory solutions{sol} '.sto'])  ;

       traj.resampleWithNumTimes(nodes*2 +1)
    
   for c = 1:guess.getControlNames.size
        
       controlname = guess.getControlNames.get(c-1).char;
        
        if contains(traj.getControlNames.char, controlname)
            mat = traj.getControlMat(controlname);
            guess.setControl(controlname,mat)
        end

    end
    
    for s = 1:guess.getStateNames.size
        
       statename = guess.getStateNames.get(s-1).char;
        
        if contains(traj.getStateNames.char, statename)
            mat = traj.getStateMat(statename);
            guess.setState(statename,mat)
        end

    end
    
    for d = 1:guess.getDerivativeNames.size
        
       derivname = guess.getDerivativeNames.get(d-1).char;
        
        if contains(traj.getDerivativeNames.char, derivname)
            mat = traj.getDerivativeMat(derivname);
            guess.setDerivative(derivname,mat)
        end

    end

    guess.setTime(traj.getTime)
    
    %guess = MocoTrajectory([pwd directory '17D50MHorse_loadsol1_impMBDA_impTenDyn_overhaulv13nolig_fullcomp_1.25.sto'])
    
elseif vel_desired == 0.75;    
    guess_name = [modeltype '_' type num2str(vel_desired + 0.5)]
    guess = MocoTrajectory([pwd target_output_directory guess_name '.sto'])

elseif vel_desired == 1.75;  %if target speed is 1.75 (and 0.1 dissipation), load a solution at 1.25 m/s with 1 dissipation
    guess_name = [modeltype '_' strrep(type,'0.1disp','1disp') num2str(vel_desired - 0.5)]
    guess = MocoTrajectory([pwd target_output_directory guess_name '.sto'])

else
    guess_name = [modeltype '_' type num2str(vel_desired - 0.5)]
    guess = MocoTrajectory([pwd target_output_directory guess_name '.sto'])


    muscles_fore = {'EEWF'; ' EE'; 'EFWE'; 'EF'; 'SEEF'; 'SE'; 'SFEE'; 'SF';'ScPSE';'ScP';'ScRSE';'ScRSF';'ScR'};
    joints_fore = {'SCT';'shoulder';'elbow';'wrist'};
    
end



solver.setGuess(guess)



%% Solve problem
% =============
gaitPredictionSolution = study.solve();

%% if it didn't converge, name it differently but still continue the script



if gaitPredictionSolution.success()== 0
    gaitPredictionSolution.unseal();
    filename=[modeltype '_' type num2str(vel_desired) '_notconverged'];
else
    filename=[modeltype '_' type num2str(vel_desired)];
end
gaitPredictionSolution.write([pwd target_output_directory filename '.sto']);

%% Generate a full stride
fullStride = opensimMoco.createPeriodicTrajectory(gaitPredictionSolution);
fullStride.write([pwd target_output_directory filename '_periodic.sto']);


%% Custom data processing script
Data = extract_solution_data_horse_v9(model,study,fullStride);

%% Add the cost function terms

for o=1:gaitPredictionSolution.getObjectiveTermNames.size()
    Data.costFunctionTerms{o,1} = gaitPredictionSolution.getObjectiveTermNames.get(o-1);
    Data.cost(o,1) = gaitPredictionSolution.getObjectiveTermByIndex(o-1);
end


%%


Data.type = type;
Data.coordinatebounds.values = [pelvis_tilt_value;
    pelvis_tx_value;
    pelvis_ty_value;
    SCT_angle_value;
    shoulder_angle_value;
    elbow_angle_value;
    wrist_angle_value;
    hip_flexion_value;
    knee_angle_value;
    ankle_angle_value];

Data.coordinatebounds.speeds = [pelvis_tilt_speed;
    pelvis_tx_speed;
    pelvis_ty_speed;
    SCT_angle_speed;
    shoulder_angle_speed;
    elbow_angle_speed;
    wrist_angle_speed;
    hip_flexion_speed;
    knee_angle_speed;
    ankle_angle_speed];

Data.coordinatebounds.names = {'pelvis tilt';'pelvis tx';'pelvis ty';'SCT angle';'shoulder angle';...
    'elbow angle';'wrist angle';'hip flexion';'knee angle';'ankle angle'};
save([pwd target_output_directory filename '_data.mat'],'-struct','Data');

if exist('Datadump')
    Datadump{end+1} = Data;

else
    Datadump{1} = Data;
end


end
end
end
end


plot_horse_data_v3(Datadump{end},'hind_left')
toc

